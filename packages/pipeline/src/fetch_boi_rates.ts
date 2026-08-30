#!/usr/bin/env -S npx tsx
/*
 * fetch_boi_rates.ts
 * ---------------------------------------------------------------------------
 * The Bank of Israel policy interest rate (ריבית בנק ישראל) daily series, from
 * the BoI SDMX statistics service (dataflow BR, series MNT_RIB_BOI_D). Powers
 * the mortgage-advisors refinancing radar (#27): compare the rate on a deal's
 * date with today's rate.
 *
 * The rate is a step function (constant between rate decisions), so we store
 * only change-points: an ascending array of { date, rate }. Lookup = the last
 * change-point on or before a date. Only RAW data is persisted (spec §7).
 *
 *   npx tsx fetch_boi_rates.ts            # download (skips if cached)
 *   npx tsx fetch_boi_rates.ts --refresh  # force re-download
 * ---------------------------------------------------------------------------
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { raw } from './paths.ts';

const SERIES = 'MNT_RIB_BOI_D';
const CSV_URL =
  'https://edge.boi.gov.il/FusionEdgeServer/sdmx/v2/data/dataflow/BOI.STATISTICS/BR/1.0/' +
  '?format=csv&startPeriod=1990-01-01';

export const BOI_RATES_CACHE = raw('boi', 'rates.json');

export interface RatePoint {
  date: string; // YYYY-MM-DD, the first day this rate took effect
  rate: number; // annual %, e.g. 4.5
}

/** Reduce a daily series to change-points (drop days where the rate is unchanged). */
function toChangePoints(daily: { date: string; rate: number }[]): RatePoint[] {
  daily.sort((a, b) => a.date.localeCompare(b.date));
  const points: RatePoint[] = [];
  for (const d of daily) {
    const prev = points[points.length - 1];
    if (!prev || prev.rate !== d.rate) points.push(d);
  }
  return points;
}

export async function fetchBoiRates(refresh = false): Promise<void> {
  fs.mkdirSync(path.dirname(BOI_RATES_CACHE), { recursive: true });
  if (!refresh && fs.existsSync(BOI_RATES_CACHE)) {
    console.log(`boi rates: cached (${BOI_RATES_CACHE})`);
    return;
  }
  const res = await fetch(CSV_URL);
  if (!res.ok) throw new Error(`boi ${res.status}`);
  const csv = await res.text();
  const [header, ...lines] = csv.split(/\r?\n/).filter((l) => l.trim());
  const cols = (header ?? '').split(',');
  const si = cols.indexOf('SERIES_CODE');
  const ti = cols.indexOf('TIME_PERIOD');
  const vi = cols.indexOf('OBS_VALUE');
  const daily: { date: string; rate: number }[] = [];
  for (const line of lines) {
    const f = line.split(',');
    if (f[si] !== SERIES) continue;
    const date = f[ti] ?? '';
    const rate = Number(f[vi]);
    if (date && Number.isFinite(rate)) daily.push({ date, rate: Math.round(rate * 100) / 100 });
  }
  const points = toChangePoints(daily);
  fs.writeFileSync(BOI_RATES_CACHE, JSON.stringify(points));
  console.log(
    `boi rates: ${daily.length} days -> ${points.length} change-points -> ${BOI_RATES_CACHE}`,
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await fetchBoiRates(process.argv.includes('--refresh'));
}
