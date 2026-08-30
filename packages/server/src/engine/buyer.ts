import {
  type Deal,
  type FairDealInput,
  type FairDealResult,
  type FairDealVerdict,
  LTV_CEILING,
  MIN_SAMPLE,
  type MortgageInput,
  type MortgageResult,
  PTI_CEILING,
  type QuerySpec,
  type RequirementTradeoff,
  type SafeRoomPremium,
  type TutorQuestion,
  isPriceable,
} from '@deallens/shared';
import { executeQuery } from './query.ts';
import { median } from './stats.ts';
import type { DealStore } from './store.ts';

// Israeli purchase costs off the top of cash: purchase tax varies; a flat ~3.5%
// (lawyer ~1.5% + agent ~2%) is a reasonable single-home approximation here.
const PURCHASE_COST_RATE = 0.035;

/** Max loan an income supports at a monthly payment, rate and term (annuity). */
export function maxLoanFromPayment(
  monthlyPayment: number,
  annualRatePct: number,
  termYears: number,
): number {
  const r = annualRatePct / 100 / 12;
  const n = termYears * 12;
  if (r === 0) return monthlyPayment * n;
  return monthlyPayment * ((1 - (1 + r) ** -n) / r);
}

export function computeMortgage(store: DealStore, input: MortgageInput): MortgageResult {
  const ltv = LTV_CEILING[input.buyerType];
  const maxMonthlyPayment = Math.round(input.netMonthlyIncome * PTI_CEILING);
  const maxLoanByIncome = Math.round(
    maxLoanFromPayment(maxMonthlyPayment, input.annualRatePct, input.termYears),
  );

  // Income path: usable cash (after purchase costs) is the equity; the home is
  // loan(income) + that equity, but the loan can't exceed ltv of the home.
  // Solve budget where loan = min(maxLoanByIncome, ltv*budget) and
  // budget = loan + equity. If income binds: budget = maxLoanByIncome + equity.
  const usableCash = input.cashOnHand / (1 + PURCHASE_COST_RATE);
  const budgetByIncome = maxLoanByIncome + usableCash;
  // Equity path: equity must cover (1-ltv) of the home → budget = cash/(1-ltv),
  // net of purchase costs.
  const budgetByEquity = usableCash / (1 - ltv);

  const budget = Math.floor(Math.min(budgetByIncome, budgetByEquity));
  const binding = budgetByIncome <= budgetByEquity ? 'income' : 'equity';
  const purchaseCosts = Math.round(usableCash * PURCHASE_COST_RATE);

  const result = executeQuery(store, {
    ...(input.city ? { city: input.city } : {}),
    price_max: budget,
  });

  return {
    maxMonthlyPayment,
    maxLoanByIncome,
    ltvCeiling: ltv,
    budgetByIncome: Math.floor(budgetByIncome),
    budgetByEquity: Math.floor(budgetByEquity),
    budget,
    binding,
    purchaseCosts,
    matchingDeals: result.totalMatches,
    sampleDeals: result.deals.slice(0, 10),
  };
}

// ---- Fair-deal score ----------------------------------------------------------

function ppsqmOf(d: Deal): number {
  return d.price_per_sqm_calc ?? (d.price_nis as number) / (d.size_sqm as number);
}

export function computeFairDeal(store: DealStore, input: FairDealInput): FairDealResult {
  const askingPpsqm = Math.round(input.askingPrice / input.size_sqm);
  const comps = store.deals.filter(
    (d) =>
      d.city === input.city &&
      (input.neighborhood === undefined || d.neighborhood === input.neighborhood) &&
      (input.rooms === undefined || d.rooms === input.rooms) &&
      isPriceable(d),
  );
  const compMedianPpsqm = median(comps.map(ppsqmOf));
  const enough = comps.length >= MIN_SAMPLE && compMedianPpsqm !== null;

  let verdict: FairDealVerdict = 'not_enough_data';
  let deltaPct: number | null = null;
  if (enough && compMedianPpsqm !== null) {
    deltaPct = ((askingPpsqm - compMedianPpsqm) / compMedianPpsqm) * 100;
    verdict =
      deltaPct <= -15
        ? 'well_below'
        : deltaPct <= -5
          ? 'below'
          : deltaPct < 5
            ? 'fair'
            : deltaPct < 15
              ? 'above'
              : 'well_above';
  }

  const compSample = [...comps]
    .sort((a, b) => (b.deal_date ?? '').localeCompare(a.deal_date ?? ''))
    .slice(0, 10);

  return {
    verdict,
    askingPpsqm,
    compMedianPpsqm,
    deltaPct: deltaPct === null ? null : Math.round(deltaPct * 10) / 10,
    comps: comps.length,
    compSample,
  };
}

// ---- Safe-room premium --------------------------------------------------------

/** Cities with >= MIN_SAMPLE priced deals both with and without a safe room. */
export function safeRoomEligibleCities(store: DealStore): string[] {
  const withCount = new Map<string, number>();
  const withoutCount = new Map<string, number>();
  for (const d of store.deals) {
    if (d.city === null || !isPriceable(d) || d.has_safe_room === null) continue;
    const m = d.has_safe_room ? withCount : withoutCount;
    m.set(d.city, (m.get(d.city) ?? 0) + 1);
  }
  return [...withCount.keys()]
    .filter(
      (c) => (withCount.get(c) ?? 0) >= MIN_SAMPLE && (withoutCount.get(c) ?? 0) >= MIN_SAMPLE,
    )
    .sort();
}

export function computeSafeRoomPremium(
  store: DealStore,
  city: string | undefined,
): SafeRoomPremium {
  const pool = store.deals.filter(
    (d) => (city === undefined || d.city === city) && isPriceable(d) && d.has_safe_room !== null,
  );
  const withSafe = pool.filter((d) => d.has_safe_room === true).map(ppsqmOf);
  const withoutSafe = pool.filter((d) => d.has_safe_room === false).map(ppsqmOf);
  const medWith = median(withSafe);
  const medWithout = median(withoutSafe);
  const enough = withSafe.length >= MIN_SAMPLE && withoutSafe.length >= MIN_SAMPLE;
  const premiumPct =
    enough && medWith !== null && medWithout !== null && medWithout !== 0
      ? Math.round((medWith / medWithout - 1) * 1000) / 10
      : null;
  return {
    city: city ?? null,
    withCount: withSafe.length,
    withoutCount: withoutSafe.length,
    medianPpsqmWith: medWith,
    medianPpsqmWithout: medWithout,
    premiumPct,
    enoughData: enough,
  };
}

// ---- Comparison duel & reality check ------------------------------------------

import type { AreaStats, ComparisonInput, RealityInput, RealityResult } from '@deallens/shared';

function areaStats(
  store: DealStore,
  label: string,
  city: string,
  neighborhood?: string,
): AreaStats {
  const pool = store.deals.filter(
    (d) =>
      d.city === city &&
      (neighborhood === undefined || d.neighborhood === neighborhood) &&
      isPriceable(d),
  );
  const prices = pool.map((d) => d.price_nis as number);
  return {
    label,
    deals: pool.length,
    medianPrice: median(prices),
    medianPpsqm: median(pool.map(ppsqmOf)),
    medianRooms: median(pool.filter((d) => d.rooms !== null).map((d) => d.rooms as number)),
    medianSize: median(pool.filter((d) => d.size_sqm !== null).map((d) => d.size_sqm as number)),
    enoughData: pool.length >= MIN_SAMPLE,
  };
}

export function computeComparison(
  store: DealStore,
  input: ComparisonInput,
): { a: AreaStats; b: AreaStats } {
  const a = areaStats(store, input.neighborhoodA ?? input.cityA, input.cityA, input.neighborhoodA);
  const b = areaStats(store, input.neighborhoodB ?? input.cityB, input.cityB, input.neighborhoodB);
  return { a, b };
}

export function computeReality(store: DealStore, input: RealityInput): RealityResult {
  const pool = store.deals.filter(
    (d) =>
      (input.city === undefined || d.city === input.city) &&
      isPriceable(d) &&
      (d.price_nis as number) <= input.budget,
  );
  const roomBuckets = new Map<number, number[]>();
  for (const d of pool) {
    if (d.rooms === null || d.size_sqm === null) continue;
    const list = roomBuckets.get(d.rooms) ?? [];
    list.push(d.size_sqm);
    roomBuckets.set(d.rooms, list);
  }
  const byRooms = [...roomBuckets.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([rooms, sizes]) => ({ rooms, deals: sizes.length, medianSize: median(sizes) }));
  return {
    budget: input.budget,
    affordable: pool.length,
    byRooms,
    medianSize: median(pool.filter((d) => d.size_sqm !== null).map((d) => d.size_sqm as number)),
    medianPpsqm: median(pool.map(ppsqmOf)),
    enoughData: pool.length >= MIN_SAMPLE,
  };
}

// ---- Market tutor (#19) -------------------------------------------------------

/** Pick a well-sampled (city, rooms) cohort and its true median ₪/sqm. */
export function buildTutorQuestion(store: DealStore, seed = Math.random()): TutorQuestion | null {
  const cohorts = new Map<string, { city: string; rooms: number; ppsqm: number[] }>();
  for (const d of store.deals) {
    if (d.city === null || d.rooms === null || !isPriceable(d)) continue;
    const key = `${d.city}|${d.rooms}`;
    const c = cohorts.get(key) ?? { city: d.city, rooms: d.rooms, ppsqm: [] };
    c.ppsqm.push(ppsqmOf(d));
    cohorts.set(key, c);
  }
  const eligible = [...cohorts.values()].filter((c) => c.ppsqm.length >= 15);
  const pick = eligible[Math.floor(seed * eligible.length) % eligible.length];
  if (!pick) return null;
  const med = median(pick.ppsqm) as number;
  return {
    city: pick.city,
    rooms: pick.rooms,
    actualMedianPpsqm: Math.round(med),
    deals: pick.ppsqm.length,
    prompt: `כמה עולה מ"ר של דירת ${pick.rooms} חדרים ב${pick.city}? (חציון)`,
  };
}

// ---- Requirement translator (#3) ---------------------------------------------

// Which QuerySpec keys are buyer "requirements" that can be individually relaxed.
// city/neighborhood anchor the search and months_back is a data window — not
// relaxable requirements — so they are excluded from the trade-off analysis.
const RELAXABLE_FIELDS: (keyof QuerySpec)[] = [
  'property_type',
  'rooms_min',
  'rooms_max',
  'price_min',
  'price_max',
  'sqm_min',
  'sqm_max',
  'year_built_min',
  'condition',
  'has_safe_room',
  'has_elevator',
  'has_parking',
  'has_balcony',
];

/**
 * Trade-off analysis for a compiled wishlist: how many deals match every
 * criterion, and — for each relaxable constraint present — how many more would
 * match if that one were dropped. This is what makes #3 different from
 * ask-the-deals: it doesn't answer a market question, it tells the buyer which
 * of THEIR requirements is the expensive/binding one.
 */
export function computeRequirementTradeoffs(
  store: DealStore,
  spec: QuerySpec,
): { baseMatches: number; tradeoffs: RequirementTradeoff[] } {
  const baseMatches = executeQuery(store, spec).totalMatches;
  const tradeoffs: RequirementTradeoff[] = [];
  for (const field of RELAXABLE_FIELDS) {
    const value = spec[field];
    if (value === undefined) continue;
    const relaxed = { ...spec };
    delete relaxed[field];
    const matchesWithout = executeQuery(store, relaxed).totalMatches;
    tradeoffs.push({
      field,
      value: value as string | number | boolean,
      matchesWithout,
      unlocked: Math.max(0, matchesWithout - baseMatches),
    });
  }
  // Most-unlocking first — the binding constraints float to the top.
  tradeoffs.sort((a, b) => b.unlocked - a.unlocked);
  return { baseMatches, tradeoffs };
}
