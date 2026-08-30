#!/usr/bin/env node
/*
 * fetch_nadlan_deals.js
 * ---------------------------------------------------------------------------
 * Fetch the public sale-transaction list for a settlement from nadlan.gov.il
 * (the Israeli government real-estate site) and write it to JSON + CSV.
 *
 * The site is a Vue SPA whose deals load from POST https://api.nadlan.gov.il/deal-data.
 * That endpoint requires a reCAPTCHA Enterprise token that only Google's reCAPTCHA
 * script can mint inside a real browser on the page. So this script drives a real
 * (headless) Chrome to the settlement's deals page, lets reCAPTCHA run genuinely,
 * and reads the decoded deal-data responses the page itself makes as it pages
 * through the results — i.e. it behaves like a normal visitor clicking "next",
 * reusing the page's own cached token rather than forging or replaying anything.
 *
 * USAGE
 *   node fetch_nadlan_deals.js <settlementId> [--headful] [--out <basename>]
 *   node fetch_nadlan_deals.js 3760
 *
 * settlementId is the `id` in the URL ?view=settlement&id=<ID>&page=deals
 * (e.g. 3760 = Oranit / אורנית).
 *
 * REQUIREMENTS
 *   npm install puppeteer          # bundles its own Chromium (easiest), OR
 *   npm install puppeteer-core     # and set CHROME_PATH to your Chrome binary
 *
 * Environment:
 *   CHROME_PATH   path to a Chrome/Chromium binary (used with puppeteer-core,
 *                 or to override puppeteer's bundled browser)
 * ---------------------------------------------------------------------------
 */

const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

// ---- args ----------------------------------------------------------------
const argv = process.argv.slice(2);
const settlementId = argv.find(a => /^\d+$/.test(a));
const headful = argv.includes('--headful');
const outIdx = argv.indexOf('--out');
const outBase = outIdx !== -1 ? argv[outIdx + 1] : null;

if (!settlementId) {
  console.error('Usage: node fetch_nadlan_deals.js <settlementId> [--headful] [--out <basename>]');
  process.exit(1);
}

const URL = `https://www.nadlan.gov.il/?view=settlement&id=${settlementId}&page=deals`;
const OUT = outBase || `nadlan_settlement_${settlementId}_deals`;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---- load a puppeteer flavour --------------------------------------------
function loadPuppeteer() {
  try { return { pptr: require('puppeteer'), core: false }; } catch {}
  try { return { pptr: require('puppeteer-core'), core: true }; } catch {}
  console.error('Missing dependency. Run:  npm install puppeteer   (or puppeteer-core + set CHROME_PATH)');
  process.exit(1);
}
function detectChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const candidates = [
    '/usr/bin/google-chrome-stable', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ];
  return candidates.find(p => { try { return fs.existsSync(p); } catch { return false; } });
}

// ---- response decoding (deal-data is base64 gzip or plain JSON) -----------
function decode(text) {
  try { return JSON.parse(text); } catch {}
  try { return JSON.parse(zlib.gunzipSync(Buffer.from(text, 'base64')).toString('utf8')); } catch {}
  return null;
}

// ---- CSV -----------------------------------------------------------------
const CSV_COLS = ['row_id','address','dealDate','dealAmount','assetArea','priceSM','roomNum',
  'floor','yearBuilt','buildingFloors','dealNature','parcelNum','neighborhoodName',
  'settlmentID','streetCode','hokHamecher'];
function toCsv(items) {
  const esc = v => {
    if (v == null) return '';
    const s = String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const lines = [CSV_COLS.join(',')];
  for (const it of items) lines.push(CSV_COLS.map(c => esc(it[c])).join(','));
  return '\uFEFF' + lines.join('\n'); // BOM so Excel reads Hebrew correctly
}

(async () => {
  const { pptr, core } = loadPuppeteer();
  const launchOpts = {
    headless: headful ? false : 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--lang=he-IL', '--window-size=1400,1000'],
  };
  if (core) {
    const exe = detectChrome();
    if (!exe) { console.error('Set CHROME_PATH to your Chrome binary (puppeteer-core has no bundled browser).'); process.exit(1); }
    launchOpts.executablePath = exe;
  } else if (process.env.CHROME_PATH) {
    launchOpts.executablePath = process.env.CHROME_PATH;
  }

  const browser = await pptr.launch(launchOpts);
  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 1000 });
  await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36');

  // Collect every deal-data chunk the page fetches.
  const byId = new Map();
  let totalRows = null;
  const addChunk = data => {
    if (!data || !Array.isArray(data.items)) return 0;
    if (typeof data.total_rows === 'number') totalRows = data.total_rows;
    let added = 0;
    for (const it of data.items) {
      const key = it.row_id ?? `${it.address}|${it.dealDate}|${it.dealAmount}`;
      if (!byId.has(key)) { byId.set(key, it); added++; }
    }
    return added;
  };
  page.on('response', async r => {
    if (!r.url().includes('/deal-data') || r.status() !== 200) return;
    try {
      const obj = decode(await r.text());
      addChunk(obj?.data || obj);
    } catch {}
  });

  console.error(`Loading ${URL}`);
  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(e => console.error('goto:', e.message));

  // Wait for the first page of deals (reCAPTCHA must complete first). Headless
  // reCAPTCHA is occasionally flaky, so reload a couple of times before giving up.
  for (let attempt = 0; attempt < 3 && byId.size === 0; attempt++) {
    if (attempt > 0) {
      console.error('no deals yet — reloading...');
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {});
    }
    for (let i = 0; i < 15 && byId.size === 0; i++) {
      await sleep(2000);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)).catch(() => {});
    }
  }
  if (byId.size === 0) {
    console.error('No deals captured — reCAPTCHA may have failed. Retry, or run with --headful.');
    await browser.close();
    process.exit(2);
  }

  // Read "current / total" from the pager, then click the forward arrow until the last page.
  const readPager = () => page.evaluate(() => {
    const el = document.querySelector('ul.pagination li.paginate');
    if (!el) return null;
    const m = (el.textContent || '').match(/(\d+)\s*\/\s*(\d+)/);
    return m ? { cur: +m[1], total: +m[2] } : null;
  }).catch(() => null);

  const clickNext = () => page.evaluate(() => {
    const pag = document.querySelector('ul.pagination');
    if (!pag) return false;
    // Forward arrow = an .arrows button that is not the (hidden) back button and is visible.
    const btns = [...pag.querySelectorAll('button.arrows')].filter(b => {
      if (b.classList.contains('backBtn')) return false;
      const li = b.closest('li');
      if (li && getComputedStyle(li).display === 'none') return false;
      return !b.disabled;
    });
    const fwd = btns[btns.length - 1];
    if (fwd) { fwd.click(); return true; }
    return false;
  }).catch(() => false);

  let pager = await readPager();
  const totalPages = pager ? pager.total : Math.ceil((totalRows || 0) / 10);
  console.error(`total_rows=${totalRows} pages=${totalPages} — paging through...`);

  let stalls = 0;
  while (pager && pager.cur < pager.total && stalls < 4) {
    const before = byId.size;
    const beforePage = pager.cur;
    const ok = await clickNext();
    if (!ok) { console.error('forward arrow not found; stopping.'); break; }
    // wait for the page indicator to advance (new deal-data arrives with it)
    for (let i = 0; i < 15; i++) {
      await sleep(1000);
      pager = await readPager();
      if (pager && pager.cur > beforePage) break;
    }
    if (!pager || pager.cur === beforePage || byId.size === before) {
      stalls++;
      console.error(`stall ${stalls} at page ${beforePage} (have ${byId.size}/${totalRows})`);
    } else {
      stalls = 0;
      process.stderr.write(`p${pager.cur}/${pager.total} (${byId.size}/${totalRows})  `);
    }
  }
  console.error('');

  const items = [...byId.values()].sort((a, b) => (a.row_id || 0) - (b.row_id || 0));
  const result = { settlement_id: Number(settlementId), source: URL, total_rows: totalRows, captured: items.length, fetched_at: new Date().toISOString(), items };
  fs.writeFileSync(path.resolve(`${OUT}.json`), JSON.stringify(result, null, 2));
  fs.writeFileSync(path.resolve(`${OUT}.csv`), toCsv(items));
  console.error(`Saved ${items.length}/${totalRows} deals -> ${OUT}.json and ${OUT}.csv`);
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
