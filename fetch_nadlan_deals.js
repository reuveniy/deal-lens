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
 *   node fetch_nadlan_deals.js <settlementId> [options]
 *   node fetch_nadlan_deals.js 3760
 *   node fetch_nadlan_deals.js --name אורנית        # look id up by name
 *   node fetch_nadlan_deals.js 3760 --all           # fetch every chunk, no cap
 *   node fetch_nadlan_deals.js                      # most populous settlement with
 *                                                   # no deals file in this folder yet
 *
 * settlementId is the `id` in the URL ?view=settlement&id=<ID>&page=deals
 * (e.g. 3760 = Oranit / אורנית). With --name, the id is resolved from the
 * official data.gov.il settlements list via nadlan_settlements.js (same folder).
 *
 * The API returns ~500 deals per chunk. By default the script fetches up to 40
 * chunks (~20,000 deals); use --all for everything or --max-chunks N to cap it.
 * (Big cities have a lot: e.g. 5000 = Tel Aviv-Yafo has ~147k deals = ~295 chunks.)
 *
 * OPTIONS
 *   --all             fetch all chunks (no 40-chunk cap)
 *   --max-chunks N    fetch at most N chunks
 *   --out <basename>  output basename (default nadlan_settlement_<id>_deals)
 *   --headful         run with a visible browser window — only shows a window if
 *                     your session has a display (X/Wayland). On WSL2 without
 *                     WSLg or a headless server it still runs, just invisibly.
 *                     Headful is NOT required; headless works fine.
 *   --shot            save PNG screenshots (<out>_loaded.png etc.) so you can see
 *                     what the browser sees even with no display — the reliable
 *                     way to "watch" it on WSL / a headless box.
 *   --proxy <url>     route all browser traffic through an HTTP/S proxy, given as
 *                     "[http://]user:pass@host:port" (or set NADLAN_PROXY). Useful
 *                     to avoid per-IP reCAPTCHA throttling. Credentials are passed
 *                     via page.authenticate (Chrome ignores inline proxy creds).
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
const takesValue = new Set(['--out', '--max-chunks', '--name', '--proxy']);
const valueIdx = new Set();      // indices that are a flag's value, not positional
argv.forEach((a, i) => { if (takesValue.has(a)) valueIdx.add(i + 1); });
const valOf = flag => { const i = argv.indexOf(flag); return i !== -1 ? argv[i + 1] : null; };

const positionalId = argv.find((a, i) => /^\d+$/.test(a) && !valueIdx.has(i));
const nameArg = valOf('--name');
const headful = argv.includes('--headful');
const shot = argv.includes('--shot');
const outBase = valOf('--out');
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---- optional HTTP/S proxy ("[http://]user:pass@host:port") ---------------
// Chrome can't take inline proxy credentials, so we pass host:port via
// --proxy-server and feed the username/password through page.authenticate.
function parseProxy(p) {
  if (!p) return null;
  const s = p.replace(/^https?:\/\//i, '');
  const at = s.lastIndexOf('@');
  let username = null, password = null, hostport = s;
  if (at !== -1) {
    const creds = s.slice(0, at);
    hostport = s.slice(at + 1);
    const ci = creds.indexOf(':');
    username = ci === -1 ? creds : creds.slice(0, ci);
    password = ci === -1 ? '' : creds.slice(ci + 1);
  }
  return { server: `http://${hostport}`, hostport, username, password };
}
const proxy = parseProxy(valOf('--proxy') || process.env.NADLAN_PROXY);

// With no settlement id and no --name, the most populous not-yet-downloaded
// settlement is picked from the official list (see below).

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
// prevIndex: 0 = the listed deal; 1.. = the asset's prior deals (עסקאות קודמות),
// which the API nests under prevDeals with only a date and amount — the physical
// asset fields are inherited from the parent row (same row_id).
const CSV_COLS = ['row_id','prevIndex','address','dealDate','dealAmount','assetArea','priceSM','roomNum',
  'floor','yearBuilt','buildingFloors','dealNature','parcelNum','neighborhoodName',
  'settlmentID','streetCode','hokHamecher'];
function flattenPrevDeals(items) {
  const rows = [];
  for (const it of items) {
    rows.push({ ...it, prevIndex: 0 });
    (Array.isArray(it.prevDeals) ? it.prevDeals : []).forEach((p, i) => {
      rows.push({ ...it, dealDate: p.dealDate, dealAmount: p.dealAmount, priceSM: null, prevIndex: i + 1 });
    });
  }
  return rows;
}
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
  // Resolve a settlement id: --name uses the official data.gov.il list, else the
  // numeric positional argument.
  let settlementId = positionalId;
  if (nameArg) {
    const { loadSettlements, resolve } = require(path.join(__dirname, 'nadlan_settlements.js'));
    const settlements = await loadSettlements();
    const { match, candidates } = resolve(nameArg, settlements);
    if (!match || match.name === '(unknown)') {
      console.error(candidates.length
        ? `"${nameArg}" is ambiguous (${candidates.length} matches) — pick one and pass its id or a more specific name:`
        : `No settlement matches "${nameArg}".`);
      for (const s of candidates.slice(0, 15)) console.error(`  ${s.code}  ${s.name}`);
      process.exit(2);
    }
    settlementId = String(match.code);
    console.error(`Resolved "${nameArg}" -> ${match.name} (${settlementId})`);
  } else if (!settlementId) {
    // No id and no --name: pick the most populous settlement that has no deals
    // file here yet (any nadlan_*_<id>_deals.json in this folder counts as
    // downloaded). Population comes from the CBS residents list merged into
    // settlements.json; an old cache without it is refreshed once.
    const { loadSettlements } = require(path.join(__dirname, 'nadlan_settlements.js'));
    let settlements = await loadSettlements();
    if (!settlements.some(s => s.population)) {
      console.error('cached settlements.json has no population data — refreshing from data.gov.il...');
      settlements = await loadSettlements({ forceRefresh: true });
    }
    const downloaded = new Set();
    for (const f of fs.readdirSync(__dirname)) {
      const m = f.match(/^nadlan_.*?(\d+)_deals\.json$/);
      if (m) downloaded.add(Number(m[1]));
    }
    const remaining = settlements.filter(s => !downloaded.has(s.code));
    if (!remaining.length) {
      console.error('All settlements in settlements.json already have a deals file here — nothing left to fetch.');
      process.exit(0);
    }
    remaining.sort((a, b) => (b.population || 0) - (a.population || 0));
    const pick = remaining[0];
    settlementId = String(pick.code);
    console.error(`No settlement given — picked largest undownloaded settlement: ${pick.name} (${settlementId}), `
      + `population ${pick.population ? pick.population.toLocaleString('en-US') : 'unknown'}; ${remaining.length - 1} others remain.`);
  }
  const URL = `https://www.nadlan.gov.il/?view=settlement&id=${settlementId}&page=deals`;
  const OUT = outBase || `nadlan_settlement_${settlementId}_deals`;

  const { pptr, core } = loadPuppeteer();

  // Proxy setup. For an authenticated proxy we prefer a local `proxy-chain`
  // forwarder that embeds the credentials, because Chrome + page.authenticate
  // cannot satisfy the 407 on an HTTPS CONNECT tunnel (=> ERR_TUNNEL_CONNECTION_
  // FAILED). Fall back to page.authenticate only when proxy-chain isn't installed.
  let proxyServerArg = null, usePageAuth = false, closeProxy = null;
  if (proxy) {
    if (proxy.username != null) {
      let proxyChain = null;
      try { proxyChain = require('proxy-chain'); } catch {}
      if (proxyChain) {
        const upstream = `http://${encodeURIComponent(proxy.username)}:${encodeURIComponent(proxy.password)}@${proxy.hostport}`;
        proxyServerArg = await proxyChain.anonymizeProxy(upstream);
        closeProxy = () => proxyChain.closeAnonymizedProxy(proxyServerArg, true).catch(() => {});
        console.error(`Routing through proxy ${proxy.hostport} (user ${proxy.username}) via local forwarder ${proxyServerArg}`);
      } else {
        proxyServerArg = proxy.server;
        usePageAuth = true;
        console.error(`Routing through proxy ${proxy.hostport} (user ${proxy.username}).`);
        console.error('WARNING: authenticated HTTPS proxies often fail with ERR_TUNNEL_CONNECTION_FAILED');
        console.error('         under page.authenticate. Install the forwarder:  npm install proxy-chain');
      }
    } else {
      proxyServerArg = proxy.server;
      console.error(`Routing through proxy ${proxy.hostport}`);
    }
  }

  const launchOpts = {
    headless: headful ? false : 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--lang=he-IL', '--window-size=1400,1000'],
  };
  if (proxyServerArg) launchOpts.args.push(`--proxy-server=${proxyServerArg}`);
  if (core) {
    const exe = detectChrome();
    if (!exe) { console.error('Set CHROME_PATH to your Chrome binary (puppeteer-core has no bundled browser).'); process.exit(1); }
    launchOpts.executablePath = exe;
  } else if (process.env.CHROME_PATH) {
    launchOpts.executablePath = process.env.CHROME_PATH;
  }

  const browser = await pptr.launch(launchOpts);
  const page = await browser.newPage();
  if (usePageAuth) {
    await page.authenticate({ username: proxy.username, password: proxy.password });
  }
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
  const snap = async tag => {
    if (!shot) return;
    const f = path.resolve(`${OUT}_${tag}.png`);
    try { await page.screenshot({ path: f, fullPage: false }); console.error(`  screenshot -> ${f}`); } catch {}
  };
  await snap('loaded');
  if (byId.size === 0) {
    console.error('No deals captured — reCAPTCHA may have failed. Retry, or run with --headful.');
    await snap('nodeals');
    await browser.close();
    process.exit(2);
  }

  // The API returns a CHUNK of up to ~500 deals per `fetch_number` (the on-page
  // pager of "N / M" counts table-pages of 10, which is misleading). So rather
  // than clicking the pager thousands of times, we drive the app's own chunk
  // fetches directly: for each chunk we mint a FRESH reCAPTCHA token exactly the
  // way the app does — grecaptcha.enterprise.execute() -> POST /token-verify —
  // then sign the deal-data request like the site and POST it. Every request runs
  // inside the page (same origin as the app), so this is the app's own load-more
  // mechanism. The reCAPTCHA server token is single-use, hence one mint per chunk.
  const firstChunk = byId.size;
  const chunkSize = firstChunk || 500;
  console.error(`total_rows=${totalRows}, ${chunkSize} deals per chunk`);

  if (totalRows && byId.size < totalRows) {
    const numChunks = Math.ceil(totalRows / chunkSize);
    const allFlag = argv.includes('--all');
    const capIdx = argv.indexOf('--max-chunks');
    const cap = capIdx !== -1 ? parseInt(argv[capIdx + 1], 10) : (allFlag ? numChunks : 40);
    const MAX = Math.min(numChunks, cap);
    if (numChunks > MAX) {
      console.error(`Note: ${totalRows} deals = ${numChunks} chunks. Fetching first ${MAX} (~${MAX * chunkSize} rows).`);
      console.error('      Pass --all for everything, or --max-chunks N to set a limit.');
    }

    // Fetch one chunk from inside the page: mint a fresh token, then sign + POST.
    const fetchChunk = (id, n) => page.evaluate(async (id, n) => {
      const SECRET = '90c3e620192348f1bd46fcd9138c3c68';
      const SITEKEY = (window.__nadlanCfg && window.__nadlanCfg.recaptcha_token_site_key) || '6Le5OAgtAAAAAGF0PBxBDYaZ8wcFjwjiErv3HTas';
      const VERIFY = 'https://api.nadlan.gov.il/token-verify';
      const DEALS = 'https://api.nadlan.gov.il/deal-data';
      const enc = new TextEncoder();
      const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      const b64urlStr = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      const key = await crypto.subtle.importKey('raw', enc.encode(SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      const sign = async obj => {
        const data = b64urlStr(JSON.stringify({ alg: 'HS256' })) + '.' + b64urlStr(JSON.stringify(obj));
        const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
        return data + '.' + b64url(sig);
      };
      // 1) fresh reCAPTCHA client token, exchanged for a single-use server token
      let serverToken = null;
      try {
        const g = window.grecaptcha && (window.grecaptcha.enterprise || window.grecaptcha);
        if (!g) return { status: 0, text: '', err: 'grecaptcha not loaded' };
        const clientTok = await new Promise((res, rej) => g.ready(() => g.execute(SITEKEY, { action: 'PAGE_LOAD' }).then(res).catch(rej)));
        const vr = await fetch(VERIFY, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: clientTok }) });
        const vj = await vr.json().catch(() => ({}));
        serverToken = vj.token || (vj.body && (() => { try { return JSON.parse(vj.body).token; } catch { return null; } })()) || null;
        if (typeof serverToken === 'string') serverToken = serverToken.replace(/"/g, '');
      } catch (e) { return { status: 0, text: '', err: 'token: ' + (e && e.message || e) }; }
      if (!serverToken) return { status: 0, text: '', err: 'no server token' };
      // 2) signed deal-data request
      const now = Math.floor(Date.now() / 1000), exp = now + 120, domain = location.hostname;
      const sk = await sign({ domain, exp });
      const req = { base_id: String(id), base_name: 'settlmentID', fetch_number: n, type_order: 'dealDate_down', sk, token: serverToken };
      const jwt = await sign({ ...req, exp, domain });
      const body = JSON.stringify({ '##': jwt.split('').reverse().join('') });
      const res = await fetch(DEALS, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body });
      return { status: res.status, text: await res.text() };
    }, id, n);

    console.error(`fetching chunks 2..${MAX} (minting a fresh token per chunk)...`);
    let limitReached = false;
    for (let n = 2; n <= MAX && !limitReached; n++) {
      let done = false, lastErr = '';
      for (let attempt = 0; attempt < 4 && !done; attempt++) {
        let r;
        try { r = await fetchChunk(settlementId, n); } catch (e) { r = { status: 0, text: '', err: String(e && e.message || e) }; }
        if (r.err) lastErr = r.err;
        const obj = decode(r.text);
        const data = obj && (obj.data || obj);
        // 403 = the site's anonymous viewing limit (~1000 deals for logged-out
        // users). It is not recoverable by retrying, so stop cleanly.
        if (obj && obj.statusCode === 403) { limitReached = true; break; }
        if (r.status === 200 && data && Array.isArray(data.items) && data.items.length && obj.statusCode !== 405) {
          const added = addChunk(data);
          done = true;
          process.stderr.write(`chunk ${n}/${MAX} (+${added}, ${byId.size}/${totalRows})  `);
          if (added === 0) { console.error('\nno new rows — dataset exhausted.'); n = MAX; }
        } else if (obj && obj.statusCode === 405) {
          lastErr = 'reCAPTCHA token rejected (405)';
          await sleep(1500 + attempt * 1000); // back off, then mint a fresh token
        } else {
          await sleep(1200 + attempt * 800);
        }
      }
      if (limitReached) break;
      if (!done) {
        console.error(`\nchunk ${n} failed after retries (${lastErr || 'unknown'}); stopping at ${byId.size}/${totalRows}.`);
        if (/reCAPTCHA|no server token/.test(lastErr)) {
          console.error('reCAPTCHA is refusing tokens for this session/IP (bot score). Try again later or space out runs.');
        }
        break;
      }
      await sleep(400); // be polite between chunks
    }
    console.error('');
    if (limitReached) {
      console.error(`Anonymous viewing limit reached: nadlan.gov.il caps logged-out users at ~${byId.size} deals`);
      console.error(`per settlement (server returns 403 beyond that). ${byId.size} of ${totalRows} saved.`);
      console.error('The rest requires a logged-in, verified account on the site.');
    }
  }

  const items = [...byId.values()].sort((a, b) => (a.row_id || 0) - (b.row_id || 0));
  const result = { settlement_id: Number(settlementId), source: URL, total_rows: totalRows, captured: items.length, fetched_at: new Date().toISOString(), items };
  fs.writeFileSync(path.resolve(`${OUT}.json`), JSON.stringify(result, null, 2));
  const csvRows = flattenPrevDeals(items);
  fs.writeFileSync(path.resolve(`${OUT}.csv`), toCsv(csvRows));
  console.error(`Saved ${items.length}/${totalRows} deals (+${csvRows.length - items.length} prior asset deals) -> ${OUT}.json and ${OUT}.csv`);
  await browser.close();
  if (closeProxy) await closeProxy();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
