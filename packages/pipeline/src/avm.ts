/**
 * DealEstimate prototype: an AVM trained on closed deals in madlan_deals_clean.csv.
 *
 * Point estimate from a random-forest model on log-price, plus a conformal
 * P10-P90 confidence band calibrated on held-out 5-fold CV residuals.
 *
 * Port of avm.py. sklearn's HistGradientBoostingRegressor is replaced by
 * ml-random-forest's RandomForestRegression, so numbers differ from the Python
 * by design; the structure, feature set and printed sections match.
 */
import { readFileSync } from 'node:fs';
import { RandomForestRegression } from 'ml-random-forest';
import Papa from 'papaparse';
import { clean } from './paths.ts';

const CSV = clean('madlan', 'madlan_deals_clean.csv');

const CONDITION_RANK: Record<string, number> = {
  'דורש שיפוץ': 0,
  שמור: 1,
  'במצב טוב': 2,
  משופץ: 3,
  'חדש מקבלן': 4,
};

// ---- small numeric helpers -------------------------------------------------

/** numpy-style linear-interpolation quantile of a numeric array. */
function quantile(values: number[], q: number): number {
  const a = values.filter((v) => Number.isFinite(v)).sort((x, y) => x - y);
  if (a.length === 0) return Number.NaN;
  if (a.length === 1) return a[0];
  const pos = q * (a.length - 1);
  const lo = Math.floor(pos);
  const frac = pos - lo;
  if (lo + 1 >= a.length) return a[lo];
  return a[lo] + frac * (a[lo + 1] - a[lo]);
}

const median = (values: number[]): number => quantile(values, 0.5);
const mean = (values: number[]): number => {
  const a = values.filter((v) => Number.isFinite(v));
  return a.length ? a.reduce((s, v) => s + v, 0) / a.length : Number.NaN;
};

/** deterministic 32-bit PRNG (mulberry32) for reproducible shuffles. */
function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates shuffle of 0..n-1 with a seeded PRNG. */
function shuffledIndices(n: number, rand: () => number): number[] {
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}

const fmtInt = (x: number): string =>
  Math.round(x).toLocaleString('en-US', { maximumFractionDigits: 0 });
const fmtPct1 = (x: number): string => `${(x * 100).toFixed(1)}%`;

// ---- data ------------------------------------------------------------------

interface Row {
  city: string;
  neighborhood: string;
  property_type: string;
  condition: string;
  rooms: number;
  size_sqm: number;
  floor: number;
  total_floors: number;
  year_built: number;
  has_elevator: number;
  has_parking: number;
  has_balcony: number;
  has_safe_room: number;
  price_nis: number;
  price_per_sqm_calc: number;
  deal_year: number;
  deal_month: number;
  deal_date: string;
}

const num = (v: unknown): number => {
  if (v === null || v === undefined || v === '') return Number.NaN;
  const n = Number(v);
  return Number.isNaN(n) ? Number.NaN : n;
};
const bool01 = (v: unknown): number =>
  v === 'True' || v === true ? 1 : v === 'False' || v === false ? 0 : Number.NaN;

function load(): Row[] {
  const text = readFileSync(CSV, 'utf8').replace(/^﻿/, '');
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
  });
  const raw = parsed.data.map((r): Row => {
    const dm = /^(\d{4})-(\d{2})-(\d{2})/.exec(r.deal_date ?? '');
    return {
      city: r.city ?? '',
      neighborhood: r.neighborhood ?? '',
      property_type: r.property_type ?? '',
      condition: r.condition ?? '',
      rooms: num(r.rooms),
      size_sqm: num(r.size_sqm),
      floor: num(r.floor),
      total_floors: num(r.total_floors),
      year_built: num(r.year_built),
      has_elevator: bool01(r.has_elevator),
      has_parking: bool01(r.has_parking),
      has_balcony: bool01(r.has_balcony),
      has_safe_room: bool01(r.has_safe_room),
      price_nis: num(r.price_nis),
      price_per_sqm_calc: num(r.price_per_sqm_calc),
      deal_year: dm ? Number(dm[1]) : Number.NaN,
      deal_month: dm ? Number(dm[2]) : Number.NaN,
      deal_date: dm ? `${dm[1]}-${dm[2]}-${dm[3]}` : (r.deal_date ?? ''),
    };
  });

  // drop junk / extreme-luxury outliers exactly as in the analysis
  const prices = raw.map((r) => r.price_nis);
  const q1 = quantile(prices, 0.25);
  const q3 = quantile(prices, 0.75);
  const hi = q3 + 3 * (q3 - q1);
  return raw.filter(
    (r) =>
      Number.isFinite(r.price_nis) &&
      r.price_nis >= 100_000 &&
      r.price_nis <= hi &&
      Number.isFinite(r.size_sqm),
  );
}

// ---- featurize -------------------------------------------------------------

const FEATURES = [
  'size_sqm',
  'rooms',
  'floor',
  'total_floors',
  'floor_ratio',
  'building_age',
  'condition_rank',
  'has_elevator',
  'has_parking',
  'has_balcony',
  'has_safe_room',
  'deal_month_idx',
  'city_ppsqm',
  'neighborhood_ppsqm',
  'property_type',
] as const;

/** leave-one-out group mean of price_per_sqm_calc; NaN when group has <2 rows. */
function looPpsqm(df: Row[], key: (r: Row) => string): number[] {
  const sum = new Map<string, number>();
  const cnt = new Map<string, number>();
  for (const r of df) {
    const k = key(r);
    sum.set(
      k,
      (sum.get(k) ?? 0) + (Number.isFinite(r.price_per_sqm_calc) ? r.price_per_sqm_calc : 0),
    );
    cnt.set(k, (cnt.get(k) ?? 0) + 1);
  }
  return df.map((r) => {
    const k = key(r);
    const n = cnt.get(k) ?? 0;
    if (n <= 1) return Number.NaN;
    return ((sum.get(k) ?? 0) - r.price_per_sqm_calc) / (n - 1);
  });
}

/** Build the raw (pre-imputation) feature matrix, columns == FEATURES. */
function featurize(df: Row[]): number[][] {
  // property_type -> integer category code (sorted-unique index, like pandas cat.codes)
  const cats = Array.from(new Set(df.map((r) => r.property_type))).sort((a, b) =>
    a.localeCompare(b),
  );
  const code = new Map(cats.map((c, i) => [c, i]));

  const cityPp = looPpsqm(df, (r) => r.city);
  const neighPp = looPpsqm(df, (r) => r.neighborhood);

  return df.map((r, i) => [
    r.size_sqm,
    r.rooms,
    r.floor,
    r.total_floors,
    r.total_floors === 0 ? Number.NaN : r.floor / r.total_floors,
    r.deal_year - r.year_built,
    r.condition in CONDITION_RANK ? CONDITION_RANK[r.condition] : Number.NaN,
    r.has_elevator,
    r.has_parking,
    r.has_balcony,
    r.has_safe_room,
    (r.deal_year - 2021) * 12 + r.deal_month,
    cityPp[i],
    neighPp[i],
    code.get(r.property_type) ?? -1,
  ]);
}

/**
 * Missing-value handling: ml-random-forest needs finite numeric input (unlike
 * sklearn's HistGradientBoostingRegressor, which splits on NaN natively). We
 * impute each column's NaNs with that column's mean over the finite values.
 * The mean is a neutral sentinel that keeps a hole from biasing a split.
 */
function imputeColumnMeans(X: number[][]): number[][] {
  const nCols = FEATURES.length;
  const means = Array.from({ length: nCols }, (_, c) => mean(X.map((row) => row[c])));
  return X.map((row) =>
    row.map((v, c) => (Number.isFinite(v) ? v : Number.isFinite(means[c]) ? means[c] : 0)),
  );
}

// ---- model -----------------------------------------------------------------

function newModel(): RandomForestRegression {
  return new RandomForestRegression({
    nEstimators: 200,
    maxFeatures: 1.0,
    replacement: true,
    seed: 42,
    selectionMethod: 'mean',
    treeOptions: { maxDepth: 15, minNumSamples: 10 },
  });
}

// ---- main ------------------------------------------------------------------

function main(): void {
  const df = load();
  const Xraw = featurize(df);
  const X = imputeColumnMeans(Xraw);
  const y = df.map((r) => Math.log(r.price_nis));
  const actual = df.map((r) => r.price_nis);
  const n = df.length;
  console.log(`training set: ${n} closed deals, ${FEATURES.length} features`);

  // 5-fold CV for honest held-out predictions
  const order = shuffledIndices(n, mulberry32(42));
  const pred = new Array<number>(n).fill(0);
  for (let f = 0; f < 5; f++) {
    const test = order.filter((_, i) => i % 5 === f);
    const testSet = new Set(test);
    const trIdx = order.filter((i) => !testSet.has(i));
    const model = newModel();
    model.train(
      trIdx.map((i) => X[i]),
      trIdx.map((i) => y[i]),
    );
    const p = model.predict(test.map((i) => X[i]));
    test.forEach((i, k) => (pred[i] = p[k]));
  }

  const est = pred.map((p) => Math.exp(p));
  const ape = est.map((e, i) => Math.abs(e - actual[i]) / actual[i]);
  const absErr = est.map((e, i) => Math.abs(e - actual[i]));

  // conformal 80% band: calibrate from held-out log-residuals
  const resid = y.map((yi, i) => yi - pred[i]);
  const qLo = quantile(resid, 0.1);
  const qHi = quantile(resid, 0.9);
  const coverage =
    actual.filter((a, i) => a >= Math.exp(pred[i] + qLo) && a <= Math.exp(pred[i] + qHi)).length /
    n;

  console.log('\n--- held-out accuracy (5-fold CV) ---');
  console.log(`median abs error   : ₪${fmtInt(median(absErr))}`);
  console.log(`median APE         : ${fmtPct1(median(ape))}`);
  console.log(`within 10% of price: ${fmtPct1(ape.filter((a) => a <= 0.1).length / n)} of deals`);
  console.log(`within 20% of price: ${fmtPct1(ape.filter((a) => a <= 0.2).length / n)} of deals`);
  console.log(`P10-P90 band covers: ${fmtPct1(coverage)} of actual prices (target 80%)`);

  // feature importance via permutation on a full fit
  const full = newModel();
  full.train(X, y);
  const fullPred = full.predict(X);
  const apeOf = (preds: number[]): number =>
    median(preds.map((p, i) => Math.abs(Math.exp(p) - actual[i]) / actual[i]));
  const base = apeOf(fullPred);

  const rand = mulberry32(0);
  const imps: [string, number][] = FEATURES.map((col, c) => {
    const shuffled = shuffledIndices(n, rand);
    const Xp = X.map((row, i) => {
      const copy = row.slice();
      copy[c] = X[shuffled[i]][c];
      return copy;
    });
    return [col, apeOf(full.predict(Xp)) - base];
  });

  console.log('\n--- what drives the estimate (permutation importance, ΔAPE) ---');
  for (const [col, v] of imps.sort((a, b) => b[1] - a[1]).slice(0, 6)) {
    console.log(`${col.padStart(18)}: +${fmtPct1(v)}`);
  }

  // demo: value one apartment "today"
  const monthIdxCol = FEATURES.indexOf('deal_month_idx');
  const maxClock = Math.max(...X.map((row) => row[monthIdxCol]));
  const sample = X[0].slice();
  sample[monthIdxCol] = maxClock;
  const p = Math.exp(full.predict([sample])[0]);
  const lo = p * Math.exp(qLo);
  const hi = p * Math.exp(qHi);
  const r0 = df[0];
  console.log('\n--- demo estimate ---');
  console.log(
    `${r0.rooms.toFixed(0)} rooms, ${r0.size_sqm.toFixed(0)} sqm, ${r0.condition}, ` +
      `${r0.neighborhood}, ${r0.city} (actually sold ${r0.deal_date} for ₪${fmtInt(r0.price_nis)})`,
  );
  console.log(`DealEstimate today: ₪${fmtInt(p)}  (80% band ₪${fmtInt(lo)} – ₪${fmtInt(hi)})`);
}

main();
