import {
  type Deal,
  MIN_SAMPLE,
  type RetroDirection,
  type RetroYear,
  type RetrospectiveInput,
  type RetrospectiveResult,
  isPriceable,
} from '@deallens/shared';
import { median } from './stats.ts';
import type { DealStore } from './store.ts';

/**
 * Yearly retrospective (#9): per-year market stats for a city over the years
 * present in the data, plus a deterministic trend (median ₪/sqm across the
 * counted span). Pure over the store — the narrative is layered on in the route
 * (templated, no LLM). A city with fewer than two well-sampled years refuses.
 */

// ±3% in median ₪/sqm across the span separates a real move from noise.
const FLAT_BAND_PCT = 3;

function ppsqmOf(d: Deal): number {
  return d.price_per_sqm_calc ?? (d.price_nis as number) / (d.size_sqm as number);
}

function yearOf(d: Deal): number | null {
  if (!d.deal_date) return null;
  const y = Number(d.deal_date.slice(0, 4));
  return Number.isFinite(y) && y > 0 ? y : null;
}

export function computeRetrospective(
  store: DealStore,
  input: RetrospectiveInput,
): RetrospectiveResult {
  const pool = (store.byCity.get(input.city) ?? []).filter(isPriceable);

  // 1. group priceable deals by close year
  const byYear = new Map<number, Deal[]>();
  for (const d of pool) {
    const y = yearOf(d);
    if (y === null) continue;
    const list = byYear.get(y);
    if (list) list.push(d);
    else byYear.set(y, [d]);
  }

  // 2. per-year stats, ascending by year
  const years: RetroYear[] = [...byYear.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([year, list]) => ({
      year,
      deals: list.length,
      medianPrice: round(median(list.map((d) => d.price_nis as number))),
      medianPpsqm: round(median(list.map(ppsqmOf))),
      enoughData: list.length >= MIN_SAMPLE,
    }));

  const totalDeals = years.reduce((n, y) => n + y.deals, 0);
  const counted = years.filter((y) => y.enoughData && y.medianPpsqm !== null);
  const countedYears = counted.length;

  // 3. trend across the counted span (endpoints in median ₪/sqm)
  const enoughData = countedYears >= 2;
  const first = enoughData ? (counted[0] as RetroYear) : null;
  const last = enoughData ? (counted[countedYears - 1] as RetroYear) : null;
  const firstPpsqm = first?.medianPpsqm ?? null;
  const lastPpsqm = last?.medianPpsqm ?? null;

  let changePct: number | null = null;
  let direction: RetroDirection | null = null;
  let peakYear: number | null = null;
  if (enoughData && firstPpsqm !== null && lastPpsqm !== null && firstPpsqm > 0) {
    changePct = Math.round(((lastPpsqm - firstPpsqm) / firstPpsqm) * 1000) / 10;
    direction =
      changePct > FLAT_BAND_PCT ? 'rising' : changePct < -FLAT_BAND_PCT ? 'falling' : 'flat';
    peakYear = counted.reduce((best, y) =>
      (y.medianPpsqm as number) > (best.medianPpsqm as number) ? y : best,
    ).year;
  }

  return {
    city: input.city,
    years,
    totalDeals,
    countedYears,
    firstYear: first?.year ?? null,
    lastYear: last?.year ?? null,
    firstPpsqm,
    lastPpsqm,
    changePct,
    direction,
    peakYear,
    enoughData,
    narrative: null,
    mode: enoughData ? 'ok' : 'insufficient',
  };
}

function round(v: number | null): number | null {
  return v === null ? null : Math.round(v);
}
