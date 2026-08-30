#!/usr/bin/env node
/*
 * nadlan_settlements.js
 * ---------------------------------------------------------------------------
 * The official list of Israeli settlements (yeshuvim) from data.gov.il
 * (Population & Immigration Authority). Its `סמל_ישוב` (settlement symbol) is
 * the SAME id nadlan.gov.il uses as `settlmentID` — e.g. 3760 = אורנית / Oranit.
 *
 * Source dataset resource:
 *   https://data.gov.il/dataset/citiesandsettelments  (resource id below)
 *
 * Used as a library by fetch_nadlan_deals.js (--name), and runnable directly:
 *
 *   node nadlan_settlements.js                 # list all (code + name)
 *   node nadlan_settlements.js אורנית           # search by name (Hebrew/English)
 *   node nadlan_settlements.js --refresh        # re-download the cached list
 *   node nadlan_settlements.js --resolve אורנית # print just the matched code
 * ---------------------------------------------------------------------------
 */

const fs = require('fs');
const path = require('path');

const RESOURCE_ID = '5c78e9fa-c2e2-4771-93ff-7f400a12f7ba';
const API = `https://data.gov.il/api/3/action/datastore_search?resource_id=${RESOURCE_ID}&limit=100000`;
const CACHE = path.join(__dirname, 'settlements.json');

const clean = s => (s == null ? '' : String(s).trim());

async function download() {
  const res = await fetch(API, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error(`data.gov.il returned HTTP ${res.status}`);
  const json = await res.json();
  if (!json.success) throw new Error('data.gov.il datastore_search returned success=false');
  const settlements = json.result.records.map(r => ({
    code: Number(clean(r['סמל_ישוב'])),
    name: clean(r['שם_ישוב']),
    name_en: clean(r['שם_ישוב_לועזי']),
    district: clean(r['שם_נפה']),
    regional_council: clean(r['שם_מועצה']),
  })).filter(s => s.code && s.name);
  return settlements;
}

/** Return the settlements list, from local cache unless forceRefresh. */
async function loadSettlements({ forceRefresh = false } = {}) {
  if (!forceRefresh && fs.existsSync(CACHE)) {
    try { return JSON.parse(fs.readFileSync(CACHE, 'utf8')); } catch {}
  }
  const settlements = await download();
  fs.writeFileSync(CACHE, JSON.stringify(settlements, null, 2));
  return settlements;
}

/**
 * Resolve a query (settlement code or name) to a settlement record.
 * Returns { match, candidates }. `match` is set for a numeric code or an
 * unambiguous name; otherwise `candidates` lists the near matches.
 */
function resolve(query, settlements) {
  const q = clean(query);
  if (/^\d+$/.test(q)) {
    const code = Number(q);
    return { match: settlements.find(s => s.code === code) || { code, name: '(unknown)' }, candidates: [] };
  }
  const norm = s => s.replace(/["'׳״]/g, '').replace(/-/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  const nq = norm(q);
  const exact = settlements.filter(s => norm(s.name) === nq || (s.name_en && norm(s.name_en) === nq));
  if (exact.length === 1) return { match: exact[0], candidates: [] };
  if (exact.length > 1) return { match: null, candidates: exact };
  const starts = settlements.filter(s => norm(s.name).startsWith(nq) || (s.name_en && norm(s.name_en).startsWith(nq)));
  if (starts.length === 1) return { match: starts[0], candidates: [] };
  const includes = settlements.filter(s => norm(s.name).includes(nq) || (s.name_en && norm(s.name_en).toLowerCase().includes(nq)));
  const pool = starts.length ? starts : includes;
  if (pool.length === 1) return { match: pool[0], candidates: [] };
  return { match: null, candidates: pool.slice(0, 25) };
}

module.exports = { loadSettlements, resolve };

// ---- CLI -----------------------------------------------------------------
if (require.main === module) {
  (async () => {
    const argv = process.argv.slice(2);
    const forceRefresh = argv.includes('--refresh');
    const resolveOnly = argv.includes('--resolve');
    const query = argv.filter(a => a !== '--refresh' && a !== '--resolve').join(' ').trim();

    const settlements = await loadSettlements({ forceRefresh });
    if (forceRefresh) console.error(`Cached ${settlements.length} settlements -> ${CACHE}`);

    if (!query) {
      if (!resolveOnly) {
        settlements.sort((a, b) => a.code - b.code);
        for (const s of settlements) console.log(`${String(s.code).padStart(6)}  ${s.name}`);
        console.error(`\n${settlements.length} settlements. Search: node nadlan_settlements.js <name>`);
      }
      return;
    }

    const { match, candidates } = resolve(query, settlements);
    if (resolveOnly) {
      if (match && match.name !== '(unknown)') { console.log(match.code); process.exit(0); }
      console.error(candidates.length ? `Ambiguous "${query}" — ${candidates.length} matches.` : `No match for "${query}".`);
      process.exit(2);
    }
    if (match) {
      console.log(`${match.code}\t${match.name}${match.name_en ? '  (' + match.name_en + ')' : ''}${match.district ? '  · ' + match.district : ''}`);
    } else if (candidates.length) {
      console.error(`"${query}" is ambiguous — ${candidates.length} matches:`);
      for (const s of candidates) console.log(`${String(s.code).padStart(6)}  ${s.name}`);
    } else {
      console.error(`No settlement matches "${query}".`);
      process.exit(2);
    }
  })().catch(e => { console.error('ERROR', e.message); process.exit(1); });
}
