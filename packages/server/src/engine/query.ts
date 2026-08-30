import {
  type Deal,
  MIN_SAMPLE,
  type QueryResult,
  type QuerySpec,
  isPriceable,
} from '@deallens/shared';
import { median } from './stats.ts';
import type { DealStore } from './store.ts';

const DEAL_LIST_CAP = 50;

/** ISO date N months before `now` (UTC), for the months_back filter. */
function monthsAgoIso(monthsBack: number, now: Date): string {
  const d = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsBack, now.getUTCDate()),
  );
  return d.toISOString().slice(0, 10);
}

export function matchesSpec(deal: Deal, spec: QuerySpec, now: Date): boolean {
  if (spec.city !== undefined && deal.city !== spec.city) return false;
  if (spec.neighborhood !== undefined && deal.neighborhood !== spec.neighborhood) return false;
  if (spec.property_type !== undefined && deal.property_type !== spec.property_type) return false;
  if (spec.condition !== undefined && deal.condition !== spec.condition) return false;
  if (spec.rooms_min !== undefined && (deal.rooms === null || deal.rooms < spec.rooms_min))
    return false;
  if (spec.rooms_max !== undefined && (deal.rooms === null || deal.rooms > spec.rooms_max))
    return false;
  if (spec.price_min !== undefined && (deal.price_nis === null || deal.price_nis < spec.price_min))
    return false;
  if (spec.price_max !== undefined && (deal.price_nis === null || deal.price_nis > spec.price_max))
    return false;
  if (spec.sqm_min !== undefined && (deal.size_sqm === null || deal.size_sqm < spec.sqm_min))
    return false;
  if (spec.sqm_max !== undefined && (deal.size_sqm === null || deal.size_sqm > spec.sqm_max))
    return false;
  if (
    spec.year_built_min !== undefined &&
    (deal.year_built === null || deal.year_built < spec.year_built_min)
  )
    return false;
  for (const key of ['has_safe_room', 'has_elevator', 'has_parking', 'has_balcony'] as const) {
    if (spec[key] !== undefined && deal[key] !== spec[key]) return false;
  }
  if (spec.months_back !== undefined) {
    if (deal.deal_date === null || deal.deal_date < monthsAgoIso(spec.months_back, now))
      return false;
  }
  return true;
}

/**
 * The deterministic engine (spine step 2): pure filtering + aggregation over
 * the in-memory store. The LLM never computes numbers — this does.
 */
export function executeQuery(store: DealStore, spec: QuerySpec, now = new Date()): QueryResult {
  const matches = store.deals.filter((d) => matchesSpec(d, spec, now));
  const priceable = matches.filter(isPriceable);
  const prices = priceable.map((d) => d.price_nis as number);
  const ppsqm = priceable.map(
    (d) => d.price_per_sqm_calc ?? (d.price_nis as number) / (d.size_sqm as number),
  );

  const sorted = [...matches].sort((a, b) => (b.deal_date ?? '').localeCompare(a.deal_date ?? ''));
  return {
    spec,
    aggregates: {
      count: priceable.length,
      medianPrice: median(prices),
      medianPpsqm: median(ppsqm),
      minPrice: prices.length ? Math.min(...prices) : null,
      maxPrice: prices.length ? Math.max(...prices) : null,
    },
    deals: sorted.slice(0, DEAL_LIST_CAP),
    totalMatches: matches.length,
    enoughData: priceable.length >= MIN_SAMPLE,
  };
}
