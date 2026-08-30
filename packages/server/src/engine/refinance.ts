import {
  type Deal,
  REFI_LTV,
  REFI_MIN_DROP_PCT,
  REFI_PRIME_MARGIN,
  REFI_TERM_MONTHS,
  type RefinanceInput,
  type RefinanceOpportunity,
  type RefinanceRadarResult,
  isPriceable,
  monthlyPayment,
  rateAt,
} from '@deallens/shared';
import type { DealStore } from './store.ts';

const DISPLAY_LIMIT = 20;

function monthsBetween(fromIso: string, toIso: string): number {
  const from = new Date(fromIso);
  const to = new Date(toIso);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return 0;
  return Math.max(
    0,
    (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth()),
  );
}

/**
 * Refinancing radar (#27): for each deal, compare the Bank-of-Israel policy rate
 * on the deal date with today's rate. When the rate has fallen by more than the
 * threshold, the borrower likely locked in a higher rate and could refinance —
 * estimate the monthly and remaining-term saving on an assumed loan. Fully
 * deterministic; assumptions (LTV, term, prime margin) are documented constants,
 * and every number is derived from the real BoI series + the deal price.
 */
export function refinanceRadar(store: DealStore, input: RefinanceInput): RefinanceRadarResult {
  const points = [...store.boiRates];
  const today = new Date().toISOString().slice(0, 10);
  const currentRate = points.length > 0 ? rateAt(points, today) : null;

  if (points.length === 0 || currentRate === null) {
    return {
      input,
      currentRate: null,
      opportunities: [],
      scanned: 0,
      totalOpportunities: 0,
      ratesAvailable: false,
    };
  }

  const opportunities: RefinanceOpportunity[] = [];
  let scanned = 0;
  for (const d of store.deals) {
    if (!isPriceable(d) || !d.deal_date) continue;
    if (input.city !== undefined && d.city !== input.city) continue;
    const rateAtDeal = rateAt(points, d.deal_date);
    if (rateAtDeal === null) continue;
    scanned++;
    const drop = Math.round((rateAtDeal - currentRate) * 100) / 100;
    if (drop <= REFI_MIN_DROP_PCT) continue;

    const opp = buildOpportunity(d, rateAtDeal, currentRate, drop, today);
    if (input.minSavings !== undefined && opp.totalSaving < input.minSavings) continue;
    opportunities.push(opp);
  }

  opportunities.sort((a, b) => b.totalSaving - a.totalSaving);
  return {
    input,
    currentRate,
    opportunities: opportunities.slice(0, DISPLAY_LIMIT),
    scanned,
    totalOpportunities: opportunities.length,
    ratesAvailable: true,
  };
}

function buildOpportunity(
  deal: Deal,
  rateAtDeal: number,
  currentRate: number,
  drop: number,
  today: string,
): RefinanceOpportunity {
  const price = deal.price_nis as number;
  const estLoan = Math.round(price * REFI_LTV);
  const elapsed = deal.deal_date ? monthsBetween(deal.deal_date, today) : 0;
  const remainingMonths = Math.max(1, REFI_TERM_MONTHS - elapsed);
  // Mortgage rate ≈ BoI policy rate + a fixed prime margin, on both sides.
  const oldPay = monthlyPayment(estLoan, rateAtDeal + REFI_PRIME_MARGIN, REFI_TERM_MONTHS);
  const newPay = monthlyPayment(estLoan, currentRate + REFI_PRIME_MARGIN, REFI_TERM_MONTHS);
  const monthlySaving = Math.round(oldPay - newPay);
  return {
    deal,
    rateAtDeal,
    currentRate,
    rateDropPct: drop,
    estLoan,
    remainingMonths,
    monthlySaving,
    totalSaving: Math.round(monthlySaving * remainingMonths),
  };
}
