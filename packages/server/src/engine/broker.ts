import {
  type BrokerCompsResult,
  type CompsAttributes,
  type Deal,
  MIN_SAMPLE,
  isPriceable,
} from '@deallens/shared';
import { median } from './stats.ts';
import type { DealStore } from './store.ts';

/** How many nearest comps a report returns. */
export const BROKER_COMPS_K = 8;

function ppsqmOf(d: Deal): number {
  return d.price_per_sqm_calc ?? (d.price_nis as number) / (d.size_sqm as number);
}

/**
 * The comparability features a subject property and a candidate deal are scored
 * on. Numeric fields may be null (data degrades per-column); a missing feature
 * on either side contributes a neutral, symmetric penalty rather than a false
 * exact match.
 */
export interface CompFeatures {
  rooms: number | null;
  size_sqm: number | null;
  year_built: number | null;
  neighborhood: string | null;
  property_type: string | null;
  condition: string | null;
  has_safe_room: boolean | null;
  has_elevator: boolean | null;
  has_parking: boolean | null;
  has_balcony: boolean | null;
}

export function featuresOfDeal(d: Deal): CompFeatures {
  return {
    rooms: d.rooms,
    size_sqm: d.size_sqm,
    year_built: d.year_built,
    neighborhood: d.neighborhood,
    property_type: d.property_type,
    condition: d.condition,
    has_safe_room: d.has_safe_room,
    has_elevator: d.has_elevator,
    has_parking: d.has_parking,
    has_balcony: d.has_balcony,
  };
}

function featuresOfSpec(spec: CompsAttributes): CompFeatures {
  return {
    rooms: spec.rooms ?? null,
    size_sqm: spec.size_sqm ?? null,
    year_built: spec.year_built ?? null,
    neighborhood: spec.neighborhood ?? null,
    property_type: spec.property_type ?? null,
    condition: spec.condition ?? null,
    has_safe_room: spec.has_safe_room ?? null,
    has_elevator: spec.has_elevator ?? null,
    has_parking: spec.has_parking ?? null,
    has_balcony: spec.has_balcony ?? null,
  };
}

const NEUTRAL = 0.5; // penalty per term when a feature is missing on either side

/** Symmetric numeric term: relative difference, or NEUTRAL when either is null. */
function numTerm(a: number | null, b: number | null, scale: number): number {
  if (a === null || b === null) return NEUTRAL;
  const denom = Math.max(Math.abs(a), Math.abs(b), scale);
  return Math.min(1, Math.abs(a - b) / denom);
}

/** Symmetric categorical/boolean term: 0 if equal, 1 if differ, NEUTRAL if unknown. */
function eqTerm(a: unknown, b: unknown): number {
  if (a === null || a === undefined || b === null || b === undefined) return NEUTRAL;
  return a === b ? 0 : 1;
}

/**
 * Distance between two properties' comparability features. Pure and symmetric —
 * `compDistance(a, b) === compDistance(b, a)` for all inputs — so nearness is a
 * true metric-like ranking, testable as a property. Lower = more comparable.
 */
export function compDistance(a: CompFeatures, b: CompFeatures): number {
  return (
    3.0 * numTerm(a.size_sqm, b.size_sqm, 40) +
    2.0 * numTerm(a.rooms, b.rooms, 2) +
    1.0 * numTerm(a.year_built, b.year_built, 25) +
    1.5 * eqTerm(a.neighborhood, b.neighborhood) +
    1.0 * eqTerm(a.property_type, b.property_type) +
    0.5 * eqTerm(a.condition, b.condition) +
    0.25 * eqTerm(a.has_safe_room, b.has_safe_room) +
    0.25 * eqTerm(a.has_elevator, b.has_elevator) +
    0.25 * eqTerm(a.has_parking, b.has_parking) +
    0.25 * eqTerm(a.has_balcony, b.has_balcony)
  );
}

/**
 * Comps engine (spine step 2): from extracted subject attributes, rank the
 * priceable closed deals in the subject's city by nearness and return the
 * k-nearest, their median ₪/sqm and price, and a value estimate. Deterministic
 * — no LLM. The city anchors the comps; without a city there is no honest
 * comparable set, so the pool is empty and the report reports "not enough data".
 */
export function computeComps(
  store: DealStore,
  spec: CompsAttributes,
  k = BROKER_COMPS_K,
): Omit<BrokerCompsResult, 'memo' | 'mode'> {
  const pool = spec.city ? store.deals.filter((d) => d.city === spec.city && isPriceable(d)) : [];

  const subject = featuresOfSpec(spec);
  const ranked = [...pool]
    .map((d) => ({ d, dist: compDistance(subject, featuresOfDeal(d)) }))
    .sort((x, y) => x.dist - y.dist || (y.d.deal_date ?? '').localeCompare(x.d.deal_date ?? ''));
  const comps = ranked.slice(0, k).map((r) => r.d);

  const rawPpsqm = median(comps.map(ppsqmOf));
  const medianPpsqm = rawPpsqm === null ? null : Math.round(rawPpsqm);
  const medianPrice = median(comps.map((d) => d.price_nis as number));
  // Estimate from the rounded median so "median ₪/sqm × size = estimate" is
  // exactly reproducible on screen.
  const estimatedValue =
    spec.size_sqm && medianPpsqm !== null ? Math.round(medianPpsqm * spec.size_sqm) : null;

  return {
    spec,
    comps,
    compCount: pool.length,
    medianPpsqm,
    medianPrice,
    estimatedValue,
    enoughData: comps.length >= MIN_SAMPLE,
  };
}
