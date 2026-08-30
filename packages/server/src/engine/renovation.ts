import {
  CONDITION_RANK,
  type Deal,
  MIN_SAMPLE,
  type RenovationInput,
  type RenovationResult,
  isPriceable,
} from '@deallens/shared';
import { median } from './stats.ts';
import type { DealStore } from './store.ts';

/**
 * Renovation arbitrage (#13): the ₪/sqm gap between a city's renovated cohort
 * (משופץ / חדש מקבלן) and its unrenovated cohort (דורש שיפוץ / שמור / במצב טוב),
 * as a ₪/sqm uplift and a % uplift, plus the ₪ it adds to a typical-size home.
 * Only rows carrying a condition value count (nadlan rows lack condition); a
 * cohort thinner than MIN_SAMPLE refuses. Pure over the store — the narrative is
 * templated in the route (no LLM).
 */

// The renovated benchmark: conditions ranked at or above "renovated".
const RENOVATED_RANK = CONDITION_RANK.משופץ as number; // 3
/** how many comp rows to surface per cohort */
const SAMPLE_SIZE = 6;

function ppsqmOf(d: Deal): number {
  return d.price_per_sqm_calc ?? (d.price_nis as number) / (d.size_sqm as number);
}

function recent(deals: Deal[]): Deal[] {
  return [...deals]
    .sort((a, b) => (b.deal_date ?? '').localeCompare(a.deal_date ?? ''))
    .slice(0, SAMPLE_SIZE);
}

/**
 * Cities where a renovation uplift can be computed responsibly: both the
 * renovated and the unrenovated cohort clear MIN_SAMPLE (condition-bearing rows
 * only). Used to populate the renovation city selector so thin cities are hidden.
 */
export function renovationEligibleCities(store: DealStore): string[] {
  const out: string[] = [];
  for (const city of store.cities) {
    let renov = 0;
    let unrenov = 0;
    for (const d of store.byCity.get(city) ?? []) {
      if (!isPriceable(d) || d.condition === null) continue;
      const rank = CONDITION_RANK[d.condition];
      if (rank === undefined) continue;
      if (rank >= RENOVATED_RANK) renov++;
      else unrenov++;
    }
    if (renov >= MIN_SAMPLE && unrenov >= MIN_SAMPLE) out.push(city);
  }
  return out;
}

export function computeRenovation(store: DealStore, input: RenovationInput): RenovationResult {
  let pool = (store.byCity.get(input.city) ?? []).filter(isPriceable);
  if (input.rooms !== undefined) pool = pool.filter((d) => d.rooms === input.rooms);

  const renovated: Deal[] = [];
  const unrenovated: Deal[] = [];
  for (const d of pool) {
    if (d.condition === null) continue; // unknown condition — not classifiable
    const rank = CONDITION_RANK[d.condition];
    if (rank === undefined) continue;
    if (rank >= RENOVATED_RANK) renovated.push(d);
    else unrenovated.push(d);
  }

  const renovatedMedianPpsqm = round(median(renovated.map(ppsqmOf)));
  const unrenovatedMedianPpsqm = round(median(unrenovated.map(ppsqmOf)));
  const enoughData = renovated.length >= MIN_SAMPLE && unrenovated.length >= MIN_SAMPLE;

  let upliftPpsqm: number | null = null;
  let upliftPct: number | null = null;
  let medianSize: number | null = null;
  let exampleUplift: number | null = null;
  if (
    enoughData &&
    renovatedMedianPpsqm !== null &&
    unrenovatedMedianPpsqm !== null &&
    unrenovatedMedianPpsqm > 0
  ) {
    upliftPpsqm = renovatedMedianPpsqm - unrenovatedMedianPpsqm;
    upliftPct = Math.round((upliftPpsqm / unrenovatedMedianPpsqm) * 1000) / 10;
    medianSize = round(median(unrenovated.map((d) => d.size_sqm as number)));
    if (medianSize !== null) exampleUplift = Math.round(upliftPpsqm * medianSize);
  }

  return {
    city: input.city,
    rooms: input.rooms ?? null,
    renovatedCount: renovated.length,
    unrenovatedCount: unrenovated.length,
    renovatedMedianPpsqm,
    unrenovatedMedianPpsqm,
    upliftPpsqm,
    upliftPct,
    medianSize,
    exampleUplift,
    sampleRenovated: recent(renovated),
    sampleUnrenovated: recent(unrenovated),
    enoughData,
    narrative: null,
    mode: enoughData ? 'ok' : 'insufficient',
  };
}

function round(v: number | null): number | null {
  return v === null ? null : Math.round(v);
}
