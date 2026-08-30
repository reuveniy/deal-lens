import {
  CONDITION_RANK,
  type Deal,
  MIN_SAMPLE,
  type PricingConfidence,
  type PricingInput,
  type PricingResult,
  type PricingScope,
  isPriceable,
} from '@deallens/shared';
import { median } from './stats.ts';
import type { DealStore } from './store.ts';

/**
 * Pricing memo AVM (#8) — a hedonic estimate over the in-memory deal store,
 * ported from the pipeline `avm.ts` prototype. The random-forest prototype's
 * top drivers were the local ₪/sqm means (`city_ppsqm` / `neighborhood_ppsqm`)
 * plus size, condition rank, building age and the amenity flags; this runtime
 * version keeps that structure but stays a pure, deterministic function so the
 * spine can compute every number without a model:
 *
 *   point ₪/sqm = local-median ₪/sqm × condition × age × floor × amenities
 *   estimate    = point ₪/sqm × size_sqm
 *
 * The confidence band comes from the *local dispersion* of the comp pool (its
 * P10/P90 ₪/sqm relative to the median), applied to the point estimate — so a
 * noisy or thin area yields a wide band, and the memo tone is sized to it.
 */

const BASELINE_RANK = 2; // 'במצב טוב' — neutral condition
const CONDITION_STEP = 0.04; // ±4% per rank away from baseline
const AGE_STEP = 0.0015; // -0.15% per year of building age
const AGE_MIN = 0.85;
const AGE_MAX = 1.05;
const FLOOR_STEP = 0.003; // +0.3% per floor, capped
const FLOOR_CAP = 20;
const AMENITY_PREMIUM = {
  has_elevator: 0.02,
  has_parking: 0.03,
  has_balcony: 0.02,
  has_safe_room: 0.04,
} as const;

/** numpy-style linear-interpolation quantile (ported from avm.ts). */
function quantile(values: number[], q: number): number | null {
  const a = values.filter((v) => Number.isFinite(v)).sort((x, y) => x - y);
  if (a.length === 0) return null;
  if (a.length === 1) return a[0] as number;
  const pos = q * (a.length - 1);
  const lo = Math.floor(pos);
  const frac = pos - lo;
  if (lo + 1 >= a.length) return a[lo] as number;
  return (a[lo] as number) + frac * ((a[lo + 1] as number) - (a[lo] as number));
}

function ppsqmOf(d: Deal): number {
  return d.price_per_sqm_calc ?? (d.price_nis as number) / (d.size_sqm as number);
}

/** Latest deal year in a pool — the "today" the estimate is valued at. */
function valuationYear(pool: readonly Deal[]): number {
  let max = 0;
  for (const d of pool) {
    const y = d.deal_date ? Number(d.deal_date.slice(0, 4)) : Number.NaN;
    if (Number.isFinite(y) && y > max) max = y;
  }
  return max > 0 ? max : new Date().getFullYear();
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Hedonic multiplier for the described property (1.0 == neutral / unknown). */
function hedonicMultiplier(input: PricingInput, year: number): number {
  let m = 1;
  const rank = input.condition !== undefined ? CONDITION_RANK[input.condition] : undefined;
  if (rank !== undefined) {
    m *= 1 + (rank - BASELINE_RANK) * CONDITION_STEP;
  }
  if (input.year_built !== undefined) {
    const age = Math.max(0, year - input.year_built);
    m *= clamp(1 - age * AGE_STEP, AGE_MIN, AGE_MAX);
  }
  if (input.floor !== undefined) {
    m *= 1 + clamp(input.floor, 0, FLOOR_CAP) * FLOOR_STEP;
  }
  for (const [key, premium] of Object.entries(AMENITY_PREMIUM)) {
    if (input[key as keyof typeof AMENITY_PREMIUM] === true) m *= 1 + premium;
  }
  return m;
}

function bucketConfidence(bandWidthPct: number): PricingConfidence {
  if (bandWidthPct < 0.2) return 'tight';
  if (bandWidthPct < 0.4) return 'moderate';
  return 'wide';
}

export function computePricing(store: DealStore, input: PricingInput): PricingResult {
  // Prefer a neighborhood pool when it clears the sample floor, else the city
  // pool — mirroring avm.ts's neighborhood_ppsqm → city_ppsqm fallback.
  const cityPool = store.deals.filter((d) => d.city === input.city && isPriceable(d));
  const neighborhoodPool =
    input.neighborhood !== undefined
      ? cityPool.filter((d) => d.neighborhood === input.neighborhood)
      : [];

  let pool: Deal[];
  let compScope: PricingScope;
  if (neighborhoodPool.length >= MIN_SAMPLE) {
    pool = neighborhoodPool;
    compScope = 'neighborhood';
  } else if (cityPool.length >= MIN_SAMPLE) {
    pool = cityPool;
    compScope = 'city';
  } else {
    pool = cityPool.length > 0 ? cityPool : neighborhoodPool;
    compScope = 'none';
  }

  const compSample = [...pool]
    .sort((a, b) => (b.deal_date ?? '').localeCompare(a.deal_date ?? ''))
    .slice(0, 10);

  const ppsqm = pool.map(ppsqmOf);
  const compMedianPpsqm = median(ppsqm);
  const enoughData = pool.length >= MIN_SAMPLE && compMedianPpsqm !== null;

  if (!enoughData || compMedianPpsqm === null) {
    return {
      estimate: null,
      low: null,
      high: null,
      pointPpsqm: null,
      compMedianPpsqm: compMedianPpsqm === null ? null : Math.round(compMedianPpsqm),
      bandWidthPct: null,
      confidence: 'wide',
      comps: pool.length,
      compScope,
      enoughData: false,
      compSample,
      memo: null,
      mode: 'insufficient',
    };
  }

  const mult = hedonicMultiplier(input, valuationYear(pool));
  const pointPpsqm = compMedianPpsqm * mult;
  const estimate = Math.round(pointPpsqm * input.size_sqm);

  // Local dispersion → band. P10/P90 relative to the comp median (both ≤ 1 and
  // ≥ 1 respectively) keep the point estimate inside [low, high] by construction.
  const p10 = quantile(ppsqm, 0.1) as number;
  const p90 = quantile(ppsqm, 0.9) as number;
  const relLow = Math.min(1, p10 / compMedianPpsqm);
  const relHigh = Math.max(1, p90 / compMedianPpsqm);
  const low = Math.round(estimate * relLow);
  const high = Math.round(estimate * relHigh);
  const bandWidthPct = Math.round(((high - low) / estimate) * 1000) / 1000;

  return {
    estimate,
    low,
    high,
    pointPpsqm: Math.round(pointPpsqm),
    compMedianPpsqm: Math.round(compMedianPpsqm),
    bandWidthPct,
    confidence: bucketConfidence(bandWidthPct),
    comps: pool.length,
    compScope,
    enoughData: true,
    compSample,
    memo: null,
    mode: 'deterministic',
  };
}

/**
 * The grounded context the memo is written from: only these numbers exist for
 * the model (grounding post-check rejects any other price it states).
 */
export function pricingContext(
  input: PricingInput,
  result: PricingResult,
): Record<string, unknown> {
  return {
    city: input.city,
    neighborhood: input.neighborhood ?? null,
    rooms: input.rooms ?? null,
    size_sqm: input.size_sqm,
    condition: input.condition ?? null,
    year_built: input.year_built ?? null,
    estimate: result.estimate,
    low: result.low,
    high: result.high,
    pointPpsqm: result.pointPpsqm,
    compMedianPpsqm: result.compMedianPpsqm,
    bandWidthPct: result.bandWidthPct,
    confidence: result.confidence,
    comps: result.comps,
    compScope: result.compScope,
    compDeals: result.compSample.slice(0, 6).map((d) => ({
      deal_id: d.deal_id,
      neighborhood: d.neighborhood,
      rooms: d.rooms,
      size_sqm: d.size_sqm,
      price_nis: d.price_nis,
      price_per_sqm_calc: d.price_per_sqm_calc,
      deal_date: d.deal_date,
    })),
  };
}
