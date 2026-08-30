/*
 * analyze.ts
 * ---------------------------------------------------------------------------
 * Port of analyze.py to plain TypeScript (no pandas — the dataframe logic is
 * implemented directly). Reads the raw madlan deals sample, normalizes/cleans
 * it, conforms each city to the official data.gov.il settlement list via a
 * Hebrew-aware fuzzy match, writes the clean CSV, and prints the same data-
 * quality checks and market-analysis aggregations the Python script prints.
 *
 *   npx tsx analyze.ts
 * ---------------------------------------------------------------------------
 */

import fs from 'node:fs';
import path from 'node:path';
import Papa from 'papaparse';
import { type Settlement, loadSettlements } from './nadlan_settlements.ts';
import { clean, raw } from './paths.ts';

const IN_CSV = raw('madlan', 'madlan_deals_sample.csv');
const OUT_CSV = clean('madlan', 'madlan_deals_clean.csv');

// ------------------------------------------------------------------ helpers
const isMissing = (v: string | undefined): boolean => v === undefined || v.trim() === '';

const parseNum = (v: string | undefined): number | null => {
  if (isMissing(v)) return null;
  const n = Number((v as string).trim());
  return Number.isFinite(n) ? n : null;
};

const TRUE_SET = new Set(['true', 'yes', '1', 'כן']);
const FALSE_SET = new Set(['false', 'no', '0', 'לא']);
const toBool = (v: string | undefined): boolean | null => {
  if (isMissing(v)) return null;
  const s = (v as string).trim().toLowerCase();
  return TRUE_SET.has(s) ? true : FALSE_SET.has(s) ? false : null;
};

const cleanPrice = (v: string | undefined): number | null => {
  if (isMissing(v)) return null;
  const s = (v as string).replace(/[₪,\s]/g, '');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

const cleanRooms = (v: string | undefined): number | null => {
  if (isMissing(v)) return null;
  const m = (v as string).match(/[\d.]+/);
  if (!m) return null;
  const n = Number.parseFloat(m[0]);
  return Number.isFinite(n) ? n : null;
};

// strip -> null for empty (mirrors astype(str).str.strip().replace({'nan','':NA}))
const strField = (v: string | undefined): string | null => {
  if (v === undefined) return null;
  const s = v.trim();
  return s === '' || s === 'nan' ? null : s;
};

const MONTHS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

interface YMD {
  y: number;
  m: number;
  d: number;
}

const cleanDate = (v: string | undefined): YMD | null => {
  if (isMissing(v)) return null;
  const s = (v as string).trim();
  let m: RegExpMatchArray | null;
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/))) return { y: +m[1], m: +m[2], d: +m[3] };
  if ((m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/))) return { y: +m[3], m: +m[2], d: +m[1] };
  if ((m = s.match(/^(\d{2})\.(\d{2})\.(\d{4})$/))) return { y: +m[3], m: +m[2], d: +m[1] };
  if ((m = s.match(/^([A-Za-z]{3})\s+(\d{4})$/))) {
    const mo = MONTHS[m[1].toLowerCase()];
    if (mo) return { y: +m[2], m: mo, d: 1 };
  }
  return null;
};

const ymdStr = (d: YMD | null): string =>
  d === null
    ? ''
    : `${String(d.y).padStart(4, '0')}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;

// numpy round-half-to-even
const roundHalfEven = (x: number): number => {
  const f = Math.floor(x);
  const diff = x - f;
  if (diff < 0.5) return f;
  if (diff > 0.5) return f + 1;
  return f % 2 === 0 ? f : f + 1;
};

// numpy/pandas linear-interpolation quantile over non-null values
const quantile = (values: number[], q: number): number => {
  const a = values.slice().sort((x, y) => x - y);
  if (a.length === 0) return Number.NaN;
  if (a.length === 1) return a[0];
  const pos = q * (a.length - 1);
  const lo = Math.floor(pos);
  const frac = pos - lo;
  if (lo + 1 >= a.length) return a[lo];
  return a[lo] + frac * (a[lo + 1] - a[lo]);
};
const median = (values: number[]): number => quantile(values, 0.5);

const mean = (values: number[]): number => values.reduce((s, v) => s + v, 0) / values.length;

// Pearson correlation over paired non-null observations
const pearson = (xs: number[], ys: number[]): number => {
  const mx = mean(xs),
    my = mean(ys);
  let sxy = 0,
    sxx = 0,
    syy = 0;
  for (let i = 0; i < xs.length; i++) {
    const dx = xs[i] - mx,
      dy = ys[i] - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  return sxy / Math.sqrt(sxx * syy);
};

// display formatters matching pandas float_format f"{v:,.1f}" etc.
const fmt1 = (v: number): string =>
  v.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmt0 = (v: number): string => v.toLocaleString('en-US', { maximumFractionDigits: 0 });
const pct = (v: number): string => `${v >= 0 ? '+' : ''}${(v * 100).toFixed(1)}%`;

// ------------------------------------------------- settlement fuzzy matching
const normName = (s: string): string =>
  s
    .replace(/[׳״'",]/g, '')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

const levenshtein = (a: string, b: string): number => {
  const m = a.length,
    n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  let cur = new Array<number>(n + 1);
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, cur] = [cur, prev];
  }
  return prev[n];
};

interface CityMatch {
  city: string;
  code: number;
}

const matchCity = (
  cityRaw: string,
  settlements: Settlement[],
  normed: { s: Settlement; forms: string[] }[],
): CityMatch | null => {
  const nc = normName(cityRaw);
  if (nc === '') return null;
  // Each settlement is matched on both its Hebrew name and its English name
  // (name_en), so an English city like "Jerusalem" maps to the canonical Hebrew
  // name. `forms` holds every normalized name variant for the settlement.
  // 1. exact normalized equality on any form
  const exact = normed.find((e) => e.forms.includes(nc));
  if (exact) return { city: exact.s.name, code: exact.s.code };
  // 2. unique startsWith (a settlement name form begins with the city string).
  //    Guarded to >=3 chars so a 2-letter abbreviation (ת"א, ב"ש) is not
  //    "confidently" bound to an unrelated town that merely shares a prefix.
  if (nc.length >= 3) {
    const starts = normed.filter((e) => e.forms.some((f) => f.startsWith(nc)));
    if (starts.length === 1) return { city: starts[0].s.name, code: starts[0].s.code };
  }
  // 3. minimum normalized Levenshtein distance over any form, when confident
  let best: { s: Settlement; sim: number } | null = null;
  for (const e of normed) {
    for (const f of e.forms) {
      const dist = levenshtein(nc, f);
      const maxLen = Math.max(nc.length, f.length) || 1;
      const sim = 1 - dist / maxLen;
      if (!best || sim > best.sim) best = { s: e.s, sim };
    }
  }
  if (best && best.sim >= 0.8) return { city: best.s.name, code: best.s.code };
  return null;
};

// ---------------------------------------------------------------- load data
const COLS = [
  'deal_id',
  'city',
  'neighborhood',
  'street',
  'property_type',
  'rooms',
  'size_sqm',
  'floor',
  'total_floors',
  'year_built',
  'condition',
  'has_elevator',
  'has_parking',
  'has_balcony',
  'has_safe_room',
  'deal_date',
  'price_nis',
  'price_per_sqm',
  'source',
] as const;

const text = fs.readFileSync(IN_CSV, 'utf-8').replace(/^﻿/, '');
const parsed = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true });
const rawRows = parsed.data;

const nRows = rawRows.length;

console.log('='.repeat(70));
console.log('1. RAW DATA OVERVIEW');
console.log('='.repeat(70));
console.log(`shape: ${nRows} rows x ${COLS.length} cols`);

// duplicate deal_ids & fully duplicated rows (on raw values)
const seenId = new Set<string>();
let dupIds = 0;
const seenRow = new Set<string>();
let dupRows = 0;
for (const r of rawRows) {
  const id = r['deal_id'] ?? '';
  if (seenId.has(id)) dupIds++;
  else seenId.add(id);
  const key = COLS.map((c) => r[c] ?? '').join('');
  if (seenRow.has(key)) dupRows++;
  else seenRow.add(key);
}
console.log(`duplicate deal_ids: ${dupIds}`);
console.log(`fully duplicated rows: ${dupRows}`);

console.log('\nmissing values per column:');
for (const c of COLS) {
  const miss = rawRows.reduce((n, r) => n + (isMissing(r[c]) ? 1 : 0), 0);
  if (miss > 0) console.log(`${c.padEnd(15)}${String(miss).padStart(4)}`);
}

console.log('\n' + '='.repeat(70));
console.log('2. DATA QUALITY ISSUES DETECTED (raw)');
console.log('='.repeat(70));
for (const col of ['has_elevator', 'has_parking', 'has_balcony', 'has_safe_room']) {
  const uniq = [
    ...new Set(rawRows.filter((r) => !isMissing(r[col])).map((r) => (r[col] as string).trim())),
  ].sort();
  console.log(`${col}: [${uniq.map((u) => `'${u}'`).join(', ')}]`);
}
const roomsUniq = [
  ...new Set(
    rawRows.filter((r) => !isMissing(r['rooms'])).map((r) => (r['rooms'] as string).trim()),
  ),
]
  .sort()
  .slice(0, 14);
console.log(`rooms sample values: [${roomsUniq.map((u) => `'${u}'`).join(', ')}]`);
const cityRawUniq = new Set(rawRows.map((r) => r['city'] ?? ''));
console.log(`city raw uniques: ${cityRawUniq.size}`);
// deterministic 8-date sample (Python uses a random sample here; values differ by design)
const withDates = rawRows.filter((r) => !isMissing(r['deal_date']));
const dateSample: string[] = [];
for (let i = 0; i < 8; i++)
  dateSample.push(
    (withDates[Math.floor((i * withDates.length) / 8)]['deal_date'] as string).trim(),
  );
console.log(`date formats sample: [${dateSample.map((d) => `'${d}'`).join(', ')}]`);
const weirdPrice = rawRows.reduce((n, r) => n + (/[₪,]/.test(r['price_nis'] ?? '') ? 1 : 0), 0);
console.log(`price_nis values containing ₪ or commas: ${weirdPrice}`);

// ------------------------------------------------------------------ cleaning
const settlements = await loadSettlements();
const normedSettlements = settlements.map((s) => {
  const forms = [normName(s.name)];
  if (s.name_en) {
    const en = normName(s.name_en);
    if (en && !forms.includes(en)) forms.push(en);
  }
  return { s, forms };
});

// build city -> canonical map over DISTINCT stripped cities (cheap)
const distinctCities = [...new Set(rawRows.map((r) => (r['city'] ?? '').trim()))];
const cityMap = new Map<string, CityMatch | null>();
for (const cty of distinctCities) cityMap.set(cty, matchCity(cty, settlements, normedSettlements));

interface Clean {
  deal_id: string;
  city: string;
  settlement_code: number | null;
  neighborhood: string | null;
  street: string | null;
  property_type: string | null;
  rooms: number | null;
  size_sqm: number | null;
  floor: number | null;
  total_floors: number | null;
  year_built: number | null;
  condition: string | null;
  has_elevator: boolean | null;
  has_parking: boolean | null;
  has_balcony: boolean | null;
  has_safe_room: boolean | null;
  deal_date: YMD | null;
  price_nis: number | null;
  price_per_sqm: number | null;
  source: string;
  price_per_sqm_calc: number | null;
}

const cleanRows: Clean[] = rawRows.map((r): Clean => {
  const cityStripped = (r['city'] ?? '').trim();
  const m = cityMap.get(cityStripped) ?? null;
  const price_nis = cleanPrice(r['price_nis']);
  const size_sqm = parseNum(r['size_sqm']);
  return {
    deal_id: r['deal_id'] ?? '',
    city: m ? m.city : cityStripped,
    settlement_code: m ? m.code : null,
    neighborhood: strField(r['neighborhood']),
    street: strField(r['street']),
    property_type: strField(r['property_type']),
    rooms: cleanRooms(r['rooms']),
    size_sqm,
    floor: parseNum(r['floor']),
    total_floors: parseNum(r['total_floors']),
    year_built: parseNum(r['year_built']),
    condition: strField(r['condition']),
    has_elevator: toBool(r['has_elevator']),
    has_parking: toBool(r['has_parking']),
    has_balcony: toBool(r['has_balcony']),
    has_safe_room: toBool(r['has_safe_room']),
    deal_date: cleanDate(r['deal_date']),
    price_nis,
    price_per_sqm: parseNum(r['price_per_sqm']),
    source: r['source'] ?? '',
    price_per_sqm_calc: price_nis !== null && size_sqm !== null ? price_nis / size_sqm : null,
  };
});

// deduplicate: drop exact duplicates (all cleaned columns), then report conflicts
const dedupKey = (c: Clean): string =>
  JSON.stringify([
    c.deal_id,
    c.city,
    c.settlement_code,
    c.neighborhood,
    c.street,
    c.property_type,
    c.rooms,
    c.size_sqm,
    c.floor,
    c.total_floors,
    c.year_built,
    c.condition,
    c.has_elevator,
    c.has_parking,
    c.has_balcony,
    c.has_safe_room,
    ymdStr(c.deal_date),
    c.price_nis,
    c.price_per_sqm,
    c.source,
    c.price_per_sqm_calc,
  ]);
const n0 = cleanRows.length;
const seenExact = new Set<string>();
const exactDeduped: Clean[] = [];
for (const c of cleanRows) {
  const k = dedupKey(c);
  if (seenExact.has(k)) continue;
  seenExact.add(k);
  exactDeduped.push(c);
}
const droppedExact = n0 - exactDeduped.length;

// conflicting same-id rows (after exact dedup) — first-seen order
const idSeen = new Set<string>();
const conflictIds: string[] = [];
const conflictIdSet = new Set<string>();
for (const c of exactDeduped) {
  if (idSeen.has(c.deal_id)) {
    if (!conflictIdSet.has(c.deal_id)) {
      conflictIds.push(c.deal_id);
      conflictIdSet.add(c.deal_id);
    }
  } else idSeen.add(c.deal_id);
}

console.log(`\ndropped ${droppedExact} exact duplicate rows`);
if (conflictIds.length) {
  console.log(
    `deal_ids with CONFLICTING duplicate rows (keeping first): [${conflictIds.map((i) => `'${i}'`).join(', ')}]`,
  );
  const tbl = exactDeduped
    .filter((c) => conflictIdSet.has(c.deal_id))
    .slice()
    .sort((a, b) => (a.deal_id < b.deal_id ? -1 : a.deal_id > b.deal_id ? 1 : 0));
  console.log(' deal_id               city property_type  size_sqm  deal_date   price_nis');
  for (const c of tbl) {
    console.log(
      `${c.deal_id}  ${(c.city ?? '').padStart(16)}  ${(c.property_type ?? '').padStart(8)}  ` +
        `${c.size_sqm === null ? '' : fmt1(c.size_sqm).padStart(7)}  ${ymdStr(c.deal_date)}  ` +
        `${c.price_nis === null ? '' : fmt1(c.price_nis)}`,
    );
  }
}

// keep first row per deal_id
const idKept = new Set<string>();
const c: Clean[] = [];
for (const row of exactDeduped) {
  if (idKept.has(row.deal_id)) continue;
  idKept.add(row.deal_id);
  c.push(row);
}

// -------------------------------------------------------------------- export
const FIELDS = [
  'deal_id',
  'city',
  'settlement_code',
  'neighborhood',
  'street',
  'property_type',
  'rooms',
  'size_sqm',
  'floor',
  'total_floors',
  'year_built',
  'condition',
  'has_elevator',
  'has_parking',
  'has_balcony',
  'has_safe_room',
  'deal_date',
  'price_nis',
  'price_per_sqm',
  'source',
  'price_per_sqm_calc',
];
const asInt = (v: number | null): string => (v === null ? '' : String(Math.trunc(v)));
const roomsStr = (v: number | null): string =>
  v === null ? '' : Number.isInteger(v) ? `${v}.0` : String(v);
const boolStr = (v: boolean | null): string => (v === null ? '' : v ? 'True' : 'False');
const trimStr = (s: string | null): string => (s === null ? '' : s.trim());

const outData: string[][] = c.map((r) => [
  trimStr(r.deal_id),
  trimStr(r.city),
  r.settlement_code === null ? '' : String(r.settlement_code),
  trimStr(r.neighborhood),
  trimStr(r.street),
  trimStr(r.property_type),
  roomsStr(r.rooms),
  asInt(r.size_sqm),
  asInt(r.floor),
  asInt(r.total_floors),
  asInt(r.year_built),
  trimStr(r.condition),
  boolStr(r.has_elevator),
  boolStr(r.has_parking),
  boolStr(r.has_balcony),
  boolStr(r.has_safe_room),
  ymdStr(r.deal_date),
  asInt(r.price_nis),
  asInt(r.price_per_sqm),
  trimStr(r.source),
  r.price_per_sqm_calc === null ? '' : String(roundHalfEven(r.price_per_sqm_calc)),
]);

fs.mkdirSync(path.dirname(OUT_CSV), { recursive: true });
fs.writeFileSync(OUT_CSV, '﻿' + Papa.unparse({ fields: FIELDS, data: outData }), 'utf-8');
console.log(`\nnormalized data written to ${OUT_CSV} (${c.length} rows)`);

// ----------------------------------------------------------- city remap info
const distinctMatched = distinctCities.filter((cty) => cty !== '' && cityMap.get(cty));
const unmatched = distinctCities.filter((cty) => cty !== '' && !cityMap.get(cty));
console.log('\n--- City conforming to data.gov.il settlements ---');
console.log(
  `distinct cities: ${distinctCities.filter((x) => x !== '').length}  |  matched: ${distinctMatched.length}  |  kept as-is (unmatched): ${unmatched.length}`,
);
if (unmatched.length)
  console.log(`unmatched (kept original): ${unmatched.map((u) => `'${u}'`).join(', ')}`);

console.log('\n' + '='.repeat(70));
console.log('3. AFTER CLEANING');
console.log('='.repeat(70));
const unparsedClean = c.reduce((n, r) => n + (r.deal_date === null ? 1 : 0), 0);
const rawDatesMissing = rawRows.reduce((n, r) => n + (isMissing(r['deal_date']) ? 1 : 0), 0);
console.log(`unparsed dates: ${unparsedClean - rawDatesMissing}`);
const cleanCitySet = new Set(c.map((r) => r.city));
console.log(`cities normalized: ${cityRawUniq.size} raw -> ${cleanCitySet.size} clean`);
console.log(`clean cities: ${[...cleanCitySet].sort().join(', ')}`);

// logical consistency checks
const future = c.reduce(
  (n, r) => n + (r.deal_date && ymdStr(r.deal_date) > '2026-08-27' ? 1 : 0),
  0,
);
const floorGt = c.reduce(
  (n, r) => n + (r.floor !== null && r.total_floors !== null && r.floor > r.total_floors ? 1 : 0),
  0,
);
const ppsqmDev = c.reduce(
  (n, r) =>
    n +
    (r.price_per_sqm !== null &&
    r.price_per_sqm_calc !== null &&
    Math.abs(r.price_per_sqm - r.price_per_sqm_calc) > 1000
      ? 1
      : 0),
  0,
);
console.log(`\nlogical issues: deals dated in the future: ${future}`);
console.log(`floor > total_floors: ${floorGt}`);
console.log(`reported vs recomputed price_per_sqm off by >1000: ${ppsqmDev}`);

const prices = c.filter((r) => r.price_nis !== null).map((r) => r.price_nis as number);
const q1 = quantile(prices, 0.25);
const q3 = quantile(prices, 0.75);
const iqrHi = q3 + 3 * (q3 - q1);
const outliers = c.filter(
  (r) => r.price_nis !== null && (r.price_nis < 100_000 || r.price_nis > iqrHi),
);
console.log(
  `\nprice outliers (<100K or >${(iqrHi / 1e6).toFixed(1)}M IQR fence): ${outliers.length}`,
);
console.log(' deal_id               city property_type  size_sqm    price_nis  price_per_sqm');
for (const r of outliers) {
  console.log(
    `${r.deal_id}  ${(r.city ?? '').padStart(16)}  ${(r.property_type ?? '').padStart(8)}  ` +
      `${r.size_sqm === null ? '' : fmt1(r.size_sqm).padStart(7)}  ${r.price_nis === null ? '' : fmt1(r.price_nis).padStart(11)}  ` +
      `${r.price_per_sqm === null ? '' : fmt1(r.price_per_sqm).padStart(9)}`,
  );
}

const a = c.filter(
  (r) =>
    r.price_nis !== null && (r.price_nis as number) >= 100_000 && (r.price_nis as number) <= iqrHi,
);
console.log(`\nanalysis subset: ${a.length} of ${c.length} deals (outliers excluded)`);

// ------------------------------------------------------------ market analysis
type Agg = { rows: Clean[] };
const groupBy = <K>(rows: Clean[], key: (r: Clean) => K | null): Map<K, Agg> => {
  const g = new Map<K, Agg>();
  for (const r of rows) {
    const k = key(r);
    if (k === null || k === undefined) continue;
    let e = g.get(k);
    if (!e) {
      e = { rows: [] };
      g.set(k, e);
    }
    e.rows.push(r);
  }
  return g;
};
const medOf = (rows: Clean[], f: (r: Clean) => number | null): number => {
  const v = rows.map(f).filter((x): x is number => x !== null);
  return median(v);
};

console.log('\n' + '='.repeat(70));
console.log('4. MARKET ANALYSIS');
console.log('='.repeat(70));

console.log('\n--- By city (sorted by median ₪/sqm) ---');
const byCity = [...groupBy(a, (r) => r.city).entries()]
  .map(([city, e]) => ({
    city,
    deals: e.rows.length,
    median_price: medOf(e.rows, (r) => r.price_nis),
    median_ppsqm: medOf(e.rows, (r) => r.price_per_sqm_calc),
    median_sqm: medOf(e.rows, (r) => r.size_sqm),
  }))
  .sort((x, y) => y.median_ppsqm - x.median_ppsqm);
console.log(
  `${'city'.padEnd(20)} ${'deals'.padStart(6)} ${'median_price'.padStart(14)} ${'median_ppsqm'.padStart(13)} ${'median_sqm'.padStart(11)}`,
);
for (const r of byCity) {
  console.log(
    `${r.city.padEnd(20)} ${String(r.deals).padStart(6)} ${fmt1(r.median_price).padStart(14)} ${fmt1(r.median_ppsqm).padStart(13)} ${fmt1(r.median_sqm).padStart(11)}`,
  );
}

console.log('\n--- By property type ---');
const byType = [...groupBy(a, (r) => r.property_type).entries()]
  .map(([t, e]) => ({
    t,
    deals: e.rows.length,
    median_price: medOf(e.rows, (r) => r.price_nis),
    median_ppsqm: medOf(e.rows, (r) => r.price_per_sqm_calc),
  }))
  .sort((x, y) => y.median_ppsqm - x.median_ppsqm);
console.log(
  `${'property_type'.padEnd(14)} ${'deals'.padStart(6)} ${'median_price'.padStart(14)} ${'median_ppsqm'.padStart(13)}`,
);
for (const r of byType)
  console.log(
    `${r.t.padEnd(14)} ${String(r.deals).padStart(6)} ${fmt1(r.median_price).padStart(14)} ${fmt1(r.median_ppsqm).padStart(13)}`,
  );

console.log('\n--- By condition ---');
const byCond = [...groupBy(a, (r) => r.condition).entries()]
  .map(([t, e]) => ({
    t,
    deals: e.rows.length,
    median_ppsqm: medOf(e.rows, (r) => r.price_per_sqm_calc),
  }))
  .sort((x, y) => y.median_ppsqm - x.median_ppsqm);
console.log(`${'condition'.padEnd(12)} ${'deals'.padStart(6)} ${'median_ppsqm'.padStart(13)}`);
for (const r of byCond)
  console.log(
    `${r.t.padEnd(12)} ${String(r.deals).padStart(6)} ${fmt1(r.median_ppsqm).padStart(13)}`,
  );

console.log('\n--- By deal year ---');
const byYear = [...groupBy(a, (r) => (r.deal_date ? r.deal_date.y : null)).entries()]
  .map(([y, e]) => ({
    y,
    deals: e.rows.length,
    median_ppsqm: medOf(e.rows, (r) => r.price_per_sqm_calc),
  }))
  .sort((x, y) => x.y - y.y);
console.log(`${'year'.padEnd(6)} ${'deals'.padStart(6)} ${'median_ppsqm'.padStart(13)}`);
for (const r of byYear)
  console.log(
    `${String(r.y).padEnd(6)} ${String(r.deals).padStart(6)} ${fmt1(r.median_ppsqm).padStart(13)}`,
  );

console.log('\n--- By source ---');
const bySource = [...groupBy(a, (r) => r.source).entries()]
  .map(([s, e]) => ({
    s,
    deals: e.rows.length,
    median_price: medOf(e.rows, (r) => r.price_nis),
  }))
  .sort((x, y) => (x.s < y.s ? -1 : x.s > y.s ? 1 : 0));
console.log(`${'source'.padEnd(12)} ${'deals'.padStart(6)} ${'median_price'.padStart(14)}`);
for (const r of bySource)
  console.log(
    `${r.s.padEnd(12)} ${String(r.deals).padStart(6)} ${fmt1(r.median_price).padStart(14)}`,
  );

console.log('\n--- Feature premiums (median ₪/sqm with vs without) ---');
for (const col of ['has_elevator', 'has_parking', 'has_balcony', 'has_safe_room'] as const) {
  const g = groupBy(a, (r) => r[col]);
  const t = g.get(true),
    f = g.get(false);
  if (t && f) {
    const wt = medOf(t.rows, (r) => r.price_per_sqm_calc);
    const wf = medOf(f.rows, (r) => r.price_per_sqm_calc);
    console.log(
      `${col.padStart(14)}: with ${fmt0(wt)}  without ${fmt0(wf)}  premium ${pct(wt / wf - 1)}`,
    );
  }
}

console.log('\n--- Correlations with price ---');
for (const col of ['rooms', 'size_sqm', 'floor', 'year_built'] as const) {
  const xs: number[] = [],
    ys: number[] = [];
  for (const r of a) {
    const y = r[col];
    if (r.price_nis !== null && y !== null) {
      xs.push(r.price_nis);
      ys.push(y);
    }
  }
  console.log(`${col.padEnd(12)} ${fmt1(pearson(xs, ys))}`);
}

console.log('\n--- Overall stats (clean subset) ---');
const statCols: { name: string; f: (r: Clean) => number | null }[] = [
  { name: 'price_nis', f: (r) => r.price_nis },
  { name: 'size_sqm', f: (r) => r.size_sqm },
  { name: 'rooms', f: (r) => r.rooms },
  { name: 'price_per_sqm_calc', f: (r) => r.price_per_sqm_calc },
];
const colVals = statCols.map((s) => a.map(s.f).filter((x): x is number => x !== null));
const statRow = (label: string, fn: (v: number[]) => number): string =>
  `${label.padEnd(6)} ` +
  colVals.map((v, i) => fmt1(fn(v)).padStart(statCols[i].name.length + 2)).join(' ');
console.log(`${''.padEnd(6)} ${statCols.map((s) => s.name.padStart(s.name.length + 2)).join(' ')}`);
console.log(statRow('mean', mean));
console.log(statRow('50%', (v) => median(v)));
console.log(statRow('min', (v) => Math.min(...v)));
console.log(statRow('max', (v) => Math.max(...v)));
