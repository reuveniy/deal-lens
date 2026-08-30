#!/usr/bin/env -S npx tsx
/*
 * fetch_nadlan_deals.ts
 * ---------------------------------------------------------------------------
 * Fetch the public sale-transaction list for a settlement from nadlan.gov.il
 * (the Israeli government real-estate site) and write it to JSON + CSV.
 *
 * The site is a Vue SPA whose deals load from POST https://api.nadlan.gov.il/deal-data.
 * That endpoint requires a reCAPTCHA Enterprise token that only Google's reCAPTCHA
 * script can mint inside a real browser on the page. So this script drives a real
 * (headless) Chrome to the settlement's deals page, lets reCAPTCHA run genuinely,
 * and for each 500-row chunk mints a fresh token the way the app does, then signs
 * and POSTs the deal-data request — i.e. the app's own load-more mechanism.
 *
 * USAGE
 *   npx tsx fetch_nadlan_deals.ts <settlementId> [options]
 *   npx tsx fetch_nadlan_deals.ts 3760
 *   npx tsx fetch_nadlan_deals.ts --name אורנית     # look id up by name
 *   npx tsx fetch_nadlan_deals.ts 3760 --all        # fetch every chunk, no cap
 *   npx tsx fetch_nadlan_deals.ts                   # most populous settlement with
 *                                                   # no deals file yet
 *
 * settlementId is the `id` in the URL ?view=settlement&id=<ID>&page=deals
 * (e.g. 3760 = Oranit / אורנית). With --name, the id is resolved from the
 * official data.gov.il settlements list via nadlan_settlements.ts.
 *
 * The API returns ~500 deals per chunk. By default up to 40 chunks (~20,000
 * deals); use --all for everything or --max-chunks N to cap it. (Big cities have
 * a lot: 5000 = Tel Aviv-Yafo has ~147k deals — but the site caps logged-out
 * users at ~1000 deals per settlement, returning 403 beyond that.)
 *
 * OPTIONS
 *   --all             fetch all chunks (no 40-chunk cap)
 *   --max-chunks N    fetch at most N chunks
 *   --out <basename>  output basename/path (default
 *                     data/raw/nadlan.gov.il/nadlan_settlement_<id>_deals)
 *   --headful         run with a visible browser window (only shows if the
 *                     session has a display; on WSL2/headless it runs invisibly)
 *   --shot            save PNG screenshots so you can see the page with no display
 *   --shell           use chrome-headless-shell (~50-70% less RAM than full
 *                     headless Chrome); A/B test that reCAPTCHA still passes
 *   --proxy <url>     route browser traffic through an HTTP/S proxy, given as
 *                     "[http://]user:pass@host:port" (or set NADLAN_PROXY)
 *
 * Images, media and fonts are blocked (request interception) to keep memory low;
 * scripts/XHR/CSS pass through so the app JS and reCAPTCHA run normally.
 *
 * REQUIREMENTS: npm install  (puppeteer + proxy-chain). Optional CHROME_PATH to
 * point at a specific Chrome/Chromium binary.
 * ---------------------------------------------------------------------------
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { type Settlement, loadSettlements, resolve } from './nadlan_settlements.ts';
import { raw } from './paths.ts';

// Deals are downloaded from nadlan.gov.il -> data/raw/nadlan.gov.il/.
const NADLAN_DIR = raw('nadlan.gov.il');

// ---- args ----------------------------------------------------------------
const argv = process.argv.slice(2);
const takesValue = new Set(['--out', '--max-chunks', '--name', '--proxy']);
const valueIdx = new Set<number>(); // indices that are a flag's value, not positional
argv.forEach((a, i) => {
  if (takesValue.has(a)) valueIdx.add(i + 1);
});
const valOf = (flag: string): string | null => {
  const i = argv.indexOf(flag);
  return i !== -1 ? (argv[i + 1] ?? null) : null;
};

const positionalId = argv.find((a, i) => /^\d+$/.test(a) && !valueIdx.has(i));
const nameArg = valOf('--name');
const headful = argv.includes('--headful');
const shot = argv.includes('--shot');
// --shell uses chrome-headless-shell (a stripped Chromium): ~50-70% less RAM,
// but a slightly different fingerprint, so A/B test that reCAPTCHA still passes.
const shell = argv.includes('--shell');
const outBase = valOf('--out');
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

// ---- optional HTTP/S proxy ("[http://]user:pass@host:port") ---------------
interface Proxy {
  server: string;
  hostport: string;
  username: string | null;
  password: string;
}
function parseProxy(p: string | null): Proxy | null {
  if (!p) return null;
  const s = p.replace(/^https?:\/\//i, '');
  const at = s.lastIndexOf('@');
  let username: string | null = null,
    password = '',
    hostport = s;
  if (at !== -1) {
    const creds = s.slice(0, at);
    hostport = s.slice(at + 1);
    const ci = creds.indexOf(':');
    username = ci === -1 ? creds : creds.slice(0, ci);
    password = ci === -1 ? '' : creds.slice(ci + 1);
  }
  return { server: `http://${hostport}`, hostport, username, password };
}
const proxy = parseProxy(valOf('--proxy') || process.env.NADLAN_PROXY || null);

// ---- puppeteer (prefer full puppeteer, fall back to puppeteer-core) --------
async function loadPuppeteer(): Promise<{ pptr: any; core: boolean }> {
  try {
    return { pptr: (await import('puppeteer')).default, core: false };
  } catch {
    /* try core */
  }
  try {
    return { pptr: (await import('puppeteer-core')).default, core: true };
  } catch {
    /* neither */
  }
  console.error(
    'Missing dependency. Run:  npm install puppeteer   (or puppeteer-core + set CHROME_PATH)',
  );
  process.exit(1);
}
function detectChrome(): string | undefined {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const candidates = [
    '/usr/bin/google-chrome-stable',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ];
  return candidates.find((p) => {
    try {
      return fs.existsSync(p);
    } catch {
      return false;
    }
  });
}

// ---- response decoding (deal-data is base64 gzip or plain JSON) -----------
interface PrevDeal {
  dealDate: string;
  dealAmount: number;
}
interface Deal {
  row_id?: number;
  address?: string;
  dealDate?: string;
  dealAmount?: number;
  prevDeals?: PrevDeal[];
  prevIndex?: number;
  [k: string]: unknown;
}
interface DealData {
  items?: Deal[];
  total_rows?: number;
}
interface DealResponse {
  data?: DealData;
  statusCode?: number;
  items?: Deal[];
  total_rows?: number;
}

function decode(text: string): DealResponse | null {
  try {
    return JSON.parse(text) as DealResponse;
  } catch {
    /* not plain JSON */
  }
  try {
    return JSON.parse(
      zlib.gunzipSync(Buffer.from(text, 'base64')).toString('utf8'),
    ) as DealResponse;
  } catch {
    /* not gzip */
  }
  return null;
}

// ---- CSV -----------------------------------------------------------------
// prevIndex: 0 = the listed deal; 1.. = the asset's prior deals (עסקאות קודמות),
// which the API nests under prevDeals with only a date and amount — the physical
// asset fields are inherited from the parent row (same row_id).
const CSV_COLS = [
  'row_id',
  'prevIndex',
  'address',
  'dealDate',
  'dealAmount',
  'assetArea',
  'priceSM',
  'roomNum',
  'floor',
  'yearBuilt',
  'buildingFloors',
  'dealNature',
  'parcelNum',
  'neighborhoodName',
  'settlmentID',
  'streetCode',
  'hokHamecher',
];
function flattenPrevDeals(items: Deal[]): Deal[] {
  const rows: Deal[] = [];
  for (const it of items) {
    rows.push({ ...it, prevIndex: 0 });
    (Array.isArray(it.prevDeals) ? it.prevDeals : []).forEach((p, i) => {
      rows.push({
        ...it,
        dealDate: p.dealDate,
        dealAmount: p.dealAmount,
        priceSM: null,
        prevIndex: i + 1,
      });
    });
  }
  return rows;
}
function toCsv(items: Deal[]): string {
  const esc = (v: unknown): string => {
    if (v == null) return '';
    const s = String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const lines = [CSV_COLS.join(',')];
  for (const it of items) lines.push(CSV_COLS.map((c) => esc(it[c])).join(','));
  return '\uFEFF' + lines.join('\n'); // BOM so Excel reads Hebrew correctly
}

async function main(): Promise<void> {
  // Resolve a settlement id: --name uses the official list, else the positional
  // argument, else the most populous settlement not yet downloaded.
  let settlementId = positionalId;
  if (nameArg) {
    const settlements = await loadSettlements();
    const { match, candidates } = resolve(nameArg, settlements);
    if (!match || match.name === '(unknown)') {
      console.error(
        candidates.length
          ? `"${nameArg}" is ambiguous (${candidates.length} matches) — pick one and pass its id or a more specific name:`
          : `No settlement matches "${nameArg}".`,
      );
      for (const s of candidates.slice(0, 15)) console.error(`  ${s.code}  ${s.name}`);
      process.exit(2);
    }
    settlementId = String(match.code);
    console.error(`Resolved "${nameArg}" -> ${match.name} (${settlementId})`);
  } else if (!settlementId) {
    // No id and no --name: pick the most populous settlement with no deals file
    // yet (any nadlan_*_<id>_deals.json in the raw folder counts as downloaded).
    let settlements = await loadSettlements();
    if (!settlements.some((s) => s.population)) {
      console.error(
        'cached settlements.json has no population data — refreshing from data.gov.il...',
      );
      settlements = await loadSettlements({ forceRefresh: true });
    }
    const downloaded = new Set<number>();
    const scanDir = fs.existsSync(NADLAN_DIR) ? fs.readdirSync(NADLAN_DIR) : [];
    for (const f of scanDir) {
      const m = f.match(/^nadlan_.*?(\d+)_deals\.json$/);
      if (m) downloaded.add(Number(m[1]));
    }
    const remaining = settlements.filter((s: Settlement) => !downloaded.has(s.code));
    if (!remaining.length) {
      console.error(
        'All settlements in settlements.json already have a deals file here — nothing left to fetch.',
      );
      process.exit(0);
    }
    remaining.sort((a, b) => (b.population || 0) - (a.population || 0));
    const pick = remaining[0]!;
    settlementId = String(pick.code);
    console.error(
      `No settlement given — picked largest undownloaded settlement: ${pick.name} (${settlementId}), ` +
        `population ${pick.population ? pick.population.toLocaleString('en-US') : 'unknown'}; ${remaining.length - 1} others remain.`,
    );
  }

  const url = `https://www.nadlan.gov.il/?view=settlement&id=${settlementId}&page=deals`;
  fs.mkdirSync(NADLAN_DIR, { recursive: true });
  const OUT = outBase || path.join(NADLAN_DIR, `nadlan_settlement_${settlementId}_deals`);

  const { pptr, core } = await loadPuppeteer();

  // Proxy setup. For an authenticated proxy we prefer a local `proxy-chain`
  // forwarder that embeds the credentials, because Chrome + page.authenticate
  // cannot satisfy the 407 on an HTTPS CONNECT tunnel (=> ERR_TUNNEL_CONNECTION_
  // FAILED). Fall back to page.authenticate only when proxy-chain isn't installed.
  let proxyServerArg: string | null = null,
    usePageAuth = false,
    closeProxy: (() => Promise<void>) | null = null;
  if (proxy) {
    if (proxy.username != null) {
      let proxyChain: any = null;
      try {
        proxyChain = await import('proxy-chain');
      } catch {
        /* not installed */
      }
      if (proxyChain) {
        const upstream = `http://${encodeURIComponent(proxy.username)}:${encodeURIComponent(proxy.password)}@${proxy.hostport}`;
        proxyServerArg = await proxyChain.anonymizeProxy(upstream);
        closeProxy = () => proxyChain.closeAnonymizedProxy(proxyServerArg, true).catch(() => {});
        console.error(
          `Routing through proxy ${proxy.hostport} (user ${proxy.username}) via local forwarder ${proxyServerArg}`,
        );
      } else {
        proxyServerArg = proxy.server;
        usePageAuth = true;
        console.error(`Routing through proxy ${proxy.hostport} (user ${proxy.username}).`);
        console.error(
          'WARNING: authenticated HTTPS proxies often fail with ERR_TUNNEL_CONNECTION_FAILED',
        );
        console.error(
          '         under page.authenticate. Install the forwarder:  npm install proxy-chain',
        );
      }
    } else {
      proxyServerArg = proxy.server;
      console.error(`Routing through proxy ${proxy.hostport}`);
    }
  }

  const launchOpts: { headless: boolean | 'shell'; args: string[]; executablePath?: string } = {
    headless: headful ? false : shell ? 'shell' : true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      // memory trims (safe for reCAPTCHA — none touch JS execution or fingerprint)
      '--disable-gpu',
      '--disable-extensions',
      '--disable-background-networking',
      '--js-flags=--max-old-space-size=512', // cap V8 heap
      '--lang=he-IL',
      '--window-size=1400,1000',
    ],
  };
  if (proxyServerArg) launchOpts.args.push(`--proxy-server=${proxyServerArg}`);
  if (core) {
    const exe = detectChrome();
    if (!exe) {
      console.error(
        'Set CHROME_PATH to your Chrome binary (puppeteer-core has no bundled browser).',
      );
      process.exit(1);
    }
    launchOpts.executablePath = exe;
  } else if (process.env.CHROME_PATH) {
    launchOpts.executablePath = process.env.CHROME_PATH;
  }

  const browser = await pptr.launch(launchOpts);
  const page = await browser.newPage();
  if (usePageAuth && proxy) {
    await page.authenticate({ username: proxy.username, password: proxy.password });
  }
  await page.setViewport({ width: 1400, height: 1000 });
  await page.setUserAgent(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
  );

  // Block heavy, non-essential resources (images, media, fonts — e.g. govmap
  // tiles) to cut memory and bandwidth. Scripts, XHR/fetch, stylesheets and
  // documents always pass through, so the app JS and reCAPTCHA (google.com /
  // gstatic.com) run exactly as normal — only pixels the deals don't need are dropped.
  const BLOCKED_TYPES = new Set(['image', 'media', 'font']);
  await page.setRequestInterception(true);
  page.on('request', (req: any) => {
    if (BLOCKED_TYPES.has(req.resourceType())) req.abort().catch(() => {});
    else req.continue().catch(() => {});
  });

  // Collect every deal-data chunk the page fetches.
  const byId = new Map<number | string, Deal>();
  let totalRows: number | null = null;
  const addChunk = (data: DealData | undefined): number => {
    if (!data || !Array.isArray(data.items)) return 0;
    if (typeof data.total_rows === 'number') totalRows = data.total_rows;
    let added = 0;
    for (const it of data.items) {
      const key = it.row_id ?? `${it.address}|${it.dealDate}|${it.dealAmount}`;
      if (!byId.has(key)) {
        byId.set(key, it);
        added++;
      }
    }
    return added;
  };
  page.on('response', async (r: any) => {
    if (!r.url().includes('/deal-data') || r.status() !== 200) return;
    try {
      const obj = decode(await r.text());
      addChunk(obj?.data || (obj as DealData | undefined));
    } catch {
      /* ignore */
    }
  });

  console.error(`Loading ${url}`);
  await page
    .goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 })
    .catch((e: Error) => console.error('goto:', e.message));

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
  const snap = async (tag: string): Promise<void> => {
    if (!shot) return;
    const f = path.resolve(`${OUT}_${tag}.png`);
    try {
      await page.screenshot({ path: f, fullPage: false });
      console.error(`  screenshot -> ${f}`);
    } catch {
      /* ignore */
    }
  };
  await snap('loaded');
  if (byId.size === 0) {
    console.error('No deals captured — reCAPTCHA may have failed. Retry, or run with --headful.');
    await snap('nodeals');
    await browser.close();
    if (closeProxy) await closeProxy();
    process.exit(2);
  }

  // The API returns a CHUNK of up to ~500 deals per `fetch_number`. Rather than
  // clicking the 10-per-page table pager thousands of times, drive the app's own
  // chunk fetches: for each chunk mint a FRESH reCAPTCHA token the way the app
  // does (grecaptcha.enterprise.execute -> POST /token-verify), then sign the
  // deal-data request and POST it. The server token is single-use, so one per chunk.
  const firstChunk = byId.size;
  const chunkSize = firstChunk || 500;
  console.error(`total_rows=${totalRows}, ${chunkSize} deals per chunk`);

  if (totalRows && byId.size < totalRows) {
    const numChunks = Math.ceil(totalRows / chunkSize);
    const allFlag = argv.includes('--all');
    const capIdx = argv.indexOf('--max-chunks');
    const cap = capIdx !== -1 ? Number.parseInt(argv[capIdx + 1]!, 10) : allFlag ? numChunks : 40;
    const MAX = Math.min(numChunks, cap);
    if (numChunks > MAX) {
      console.error(
        `Note: ${totalRows} deals = ${numChunks} chunks. Fetching first ${MAX} (~${MAX * chunkSize} rows).`,
      );
      console.error('      Pass --all for everything, or --max-chunks N to set a limit.');
    }

    // Fetch one chunk from inside the page: mint a fresh token, then sign + POST.
    const fetchChunk = (
      id: string,
      n: number,
    ): Promise<{ status: number; text: string; err?: string }> =>
      page.evaluate(
        async (id: string, n: number) => {
          const SECRET = '90c3e620192348f1bd46fcd9138c3c68';
          const w = window as any;
          const SITEKEY =
            (w.__nadlanCfg && w.__nadlanCfg.recaptcha_token_site_key) ||
            '6Le5OAgtAAAAAGF0PBxBDYaZ8wcFjwjiErv3HTas';
          const VERIFY = 'https://api.nadlan.gov.il/token-verify';
          const DEALS = 'https://api.nadlan.gov.il/deal-data';
          const enc = new TextEncoder();
          const b64url = (buf: ArrayBuffer): string =>
            btoa(String.fromCharCode(...new Uint8Array(buf)))
              .replace(/\+/g, '-')
              .replace(/\//g, '_')
              .replace(/=+$/, '');
          const b64urlStr = (s: string): string =>
            btoa(unescape(encodeURIComponent(s)))
              .replace(/\+/g, '-')
              .replace(/\//g, '_')
              .replace(/=+$/, '');
          const key = await crypto.subtle.importKey(
            'raw',
            enc.encode(SECRET),
            { name: 'HMAC', hash: 'SHA-256' },
            false,
            ['sign'],
          );
          const sign = async (obj: unknown): Promise<string> => {
            const data =
              b64urlStr(JSON.stringify({ alg: 'HS256' })) + '.' + b64urlStr(JSON.stringify(obj));
            const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
            return data + '.' + b64url(sig);
          };
          // 1) fresh reCAPTCHA client token, exchanged for a single-use server token
          let serverToken: string | null = null;
          try {
            const g = w.grecaptcha && (w.grecaptcha.enterprise || w.grecaptcha);
            if (!g) return { status: 0, text: '', err: 'grecaptcha not loaded' };
            const clientTok: string = await new Promise((res, rej) =>
              g.ready(() => g.execute(SITEKEY, { action: 'PAGE_LOAD' }).then(res).catch(rej)),
            );
            const vr = await fetch(VERIFY, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ token: clientTok }),
            });
            const vj = await vr.json().catch(() => ({}) as any);
            serverToken =
              vj.token ||
              (vj.body &&
                (() => {
                  try {
                    return JSON.parse(vj.body).token;
                  } catch {
                    return null;
                  }
                })()) ||
              null;
            if (typeof serverToken === 'string') serverToken = serverToken.replace(/"/g, '');
          } catch (e: any) {
            return { status: 0, text: '', err: 'token: ' + ((e && e.message) || e) };
          }
          if (!serverToken) return { status: 0, text: '', err: 'no server token' };
          // 2) signed deal-data request
          const now = Math.floor(Date.now() / 1000),
            exp = now + 120,
            domain = location.hostname;
          const sk = await sign({ domain, exp });
          const req = {
            base_id: String(id),
            base_name: 'settlmentID',
            fetch_number: n,
            type_order: 'dealDate_down',
            sk,
            token: serverToken,
          };
          const jwt = await sign({ ...req, exp, domain });
          const body = JSON.stringify({ '##': jwt.split('').reverse().join('') });
          const res = await fetch(DEALS, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain' },
            body,
          });
          return { status: res.status, text: await res.text() };
        },
        id,
        n,
      );

    console.error(`fetching chunks 2..${MAX} (minting a fresh token per chunk)...`);
    let limitReached = false;
    for (let n = 2; n <= MAX && !limitReached; n++) {
      let done = false,
        lastErr = '';
      for (let attempt = 0; attempt < 4 && !done; attempt++) {
        let r: { status: number; text: string; err?: string };
        try {
          r = await fetchChunk(settlementId!, n);
        } catch (e: any) {
          r = { status: 0, text: '', err: String((e && e.message) || e) };
        }
        if (r.err) lastErr = r.err;
        const obj = decode(r.text);
        const data = obj && (obj.data || (obj as DealData));
        // 403 = the site's anonymous viewing limit (~1000 deals for logged-out
        // users). It is not recoverable by retrying, so stop cleanly.
        if (obj && obj.statusCode === 403) {
          limitReached = true;
          break;
        }
        if (
          r.status === 200 &&
          data &&
          Array.isArray(data.items) &&
          data.items.length &&
          obj!.statusCode !== 405
        ) {
          const added = addChunk(data);
          done = true;
          process.stderr.write(`chunk ${n}/${MAX} (+${added}, ${byId.size}/${totalRows})  `);
          if (added === 0) {
            console.error('\nno new rows — dataset exhausted.');
            n = MAX;
          }
        } else if (obj && obj.statusCode === 405) {
          lastErr = 'reCAPTCHA token rejected (405)';
          await sleep(1500 + attempt * 1000); // back off, then mint a fresh token
        } else {
          await sleep(1200 + attempt * 800);
        }
      }
      if (limitReached) break;
      if (!done) {
        console.error(
          `\nchunk ${n} failed after retries (${lastErr || 'unknown'}); stopping at ${byId.size}/${totalRows}.`,
        );
        if (/reCAPTCHA|no server token/.test(lastErr)) {
          console.error(
            'reCAPTCHA is refusing tokens for this session/IP (bot score). Try again later or space out runs.',
          );
        }
        break;
      }
      await sleep(400); // be polite between chunks
    }
    console.error('');
    if (limitReached) {
      console.error(
        `Anonymous viewing limit reached: nadlan.gov.il caps logged-out users at ~${byId.size} deals`,
      );
      console.error(
        `per settlement (server returns 403 beyond that). ${byId.size} of ${totalRows} saved.`,
      );
      console.error('The rest requires a logged-in, verified account on the site.');
    }
  }

  const items = [...byId.values()].sort((a, b) => (a.row_id || 0) - (b.row_id || 0));
  const result = {
    settlement_id: Number(settlementId),
    source: url,
    total_rows: totalRows,
    captured: items.length,
    fetched_at: new Date().toISOString(),
    items,
  };
  fs.writeFileSync(path.resolve(`${OUT}.json`), JSON.stringify(result, null, 2));
  const csvRows = flattenPrevDeals(items);
  fs.writeFileSync(path.resolve(`${OUT}.csv`), toCsv(csvRows));
  console.error(
    `Saved ${items.length}/${totalRows} deals (+${csvRows.length - items.length} prior asset deals) -> ${OUT}.json and ${OUT}.csv`,
  );
  await browser.close();
  if (closeProxy) await closeProxy();
}

main().catch((e) => {
  console.error('FATAL', e);
  process.exit(1);
});
