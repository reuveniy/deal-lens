import { z } from 'zod';
import { DealSchema } from './deal.ts';

/** One Bank-of-Israel rate change-point: the annual % that took effect on `date`. */
export const RatePointSchema = z.object({ date: z.string(), rate: z.number() });
export type RatePoint = z.infer<typeof RatePointSchema>;

// Refinancing assumptions (deterministic, documented — never model-set). Deals
// carry no mortgage details, so the radar estimates from these.
export const REFI_LTV = 0.7; // assumed loan-to-value at purchase
export const REFI_TERM_MONTHS = 300; // assumed 25-year mortgage
export const REFI_PRIME_MARGIN = 1.5; // mortgage rate ≈ BoI policy rate + prime margin
export const REFI_MIN_DROP_PCT = 1.5; // suggest refinancing when the rate fell by > 1.5pp

/** The BoI rate in effect on `date` — the last change-point on or before it. */
export function rateAt(points: RatePoint[], date: string): number | null {
  let found: number | null = null;
  for (const p of points) {
    if (p.date <= date) found = p.rate;
    else break; // points are ascending by date
  }
  return found;
}

/** Monthly annuity payment for a loan at an annual % over n months. */
export function monthlyPayment(loan: number, annualPct: number, months: number): number {
  const r = annualPct / 100 / 12;
  if (r === 0) return loan / months;
  return (loan * r) / (1 - (1 + r) ** -months);
}

export const RefinanceInputSchema = z
  .object({
    city: z.string().min(1).max(60).optional(),
    minSavings: z.number().int().min(0).optional(),
  })
  .strict();
export type RefinanceInput = z.infer<typeof RefinanceInputSchema>;

export const RefinanceOpportunitySchema = z.object({
  deal: DealSchema,
  rateAtDeal: z.number(), // BoI policy rate on the deal date
  currentRate: z.number(), // BoI policy rate today
  rateDropPct: z.number(), // rateAtDeal - currentRate (percentage points)
  estLoan: z.number().int(), // assumed loan = price * REFI_LTV
  remainingMonths: z.number().int(), // of the assumed 25-year term
  monthlySaving: z.number().int(), // ₪/month at today's rate vs the deal-date rate
  totalSaving: z.number().int(), // monthlySaving × remainingMonths
});
export type RefinanceOpportunity = z.infer<typeof RefinanceOpportunitySchema>;

export const RefinanceRadarResultSchema = z.object({
  input: RefinanceInputSchema,
  currentRate: z.number().nullable(),
  opportunities: z.array(RefinanceOpportunitySchema),
  scanned: z.number().int(),
  totalOpportunities: z.number().int(),
  ratesAvailable: z.boolean(),
});
export type RefinanceRadarResult = z.infer<typeof RefinanceRadarResultSchema>;
