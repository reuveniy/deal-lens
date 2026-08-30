import { z } from 'zod';
import { DealSchema } from './deal.ts';

// ---- Mortgage advisor (§5) ----------------------------------------------------

/** Buyer types → Bank of Israel max LTV. */
export const BUYER_TYPES = ['single', 'upgrader', 'investor'] as const;
export type BuyerType = (typeof BUYER_TYPES)[number];
export const LTV_CEILING: Record<BuyerType, number> = {
  single: 0.75, // first / only home
  upgrader: 0.7, // replacement home
  investor: 0.5, // investment property
};
/** Practical payment-to-income ceiling banks approve (regulatory cap is 50%). */
export const PTI_CEILING = 0.4;

export const MortgageInputSchema = z.object({
  netMonthlyIncome: z.number().int().min(0).max(1_000_000),
  cashOnHand: z.number().int().min(0).max(1_000_000_000),
  buyerType: z.enum(BUYER_TYPES),
  city: z.string().min(1).max(60).optional(),
  annualRatePct: z.number().min(0.1).max(20).default(5),
  termYears: z.number().int().min(5).max(30).default(25),
});
export type MortgageInput = z.infer<typeof MortgageInputSchema>;

export const MortgageResultSchema = z.object({
  maxMonthlyPayment: z.number(),
  maxLoanByIncome: z.number(),
  ltvCeiling: z.number(),
  /** budget where income binds: loan(income) + equity spent on the home */
  budgetByIncome: z.number(),
  /** budget where equity binds: cash / (1 - ltv) minus purchase costs */
  budgetByEquity: z.number(),
  budget: z.number(),
  binding: z.enum(['income', 'equity']),
  purchaseCosts: z.number(),
  matchingDeals: z.number().int().nonnegative(),
  sampleDeals: z.array(DealSchema),
});
export type MortgageResult = z.infer<typeof MortgageResultSchema>;

// ---- Fair-deal score (#11) ----------------------------------------------------

export const FairDealInputSchema = z.object({
  city: z.string().min(1).max(60),
  neighborhood: z.string().min(1).max(60).optional(),
  rooms: z.number().min(0).max(20).optional(),
  size_sqm: z.number().int().min(5).max(2000),
  askingPrice: z.number().int().min(1),
});
export type FairDealInput = z.infer<typeof FairDealInputSchema>;

export const FairDealVerdictSchema = z.enum([
  'well_below',
  'below',
  'fair',
  'above',
  'well_above',
  'not_enough_data',
]);
export type FairDealVerdict = z.infer<typeof FairDealVerdictSchema>;

export const FairDealResultSchema = z.object({
  verdict: FairDealVerdictSchema,
  askingPpsqm: z.number(),
  compMedianPpsqm: z.number().nullable(),
  deltaPct: z.number().nullable(), // asking vs comp median, %
  comps: z.number().int().nonnegative(),
  compSample: z.array(DealSchema),
});
export type FairDealResult = z.infer<typeof FairDealResultSchema>;

// ---- Safe-room premium explorer (#14) ----------------------------------------

export const SafeRoomPremiumSchema = z.object({
  city: z.string().nullable(),
  withCount: z.number().int().nonnegative(),
  withoutCount: z.number().int().nonnegative(),
  medianPpsqmWith: z.number().nullable(),
  medianPpsqmWithout: z.number().nullable(),
  premiumPct: z.number().nullable(),
  enoughData: z.boolean(),
});
export type SafeRoomPremium = z.infer<typeof SafeRoomPremiumSchema>;

// ---- Negotiation brief (#4) ---------------------------------------------------

export const NegotiationResultSchema = z.object({
  fairDeal: FairDealResultSchema,
  /** LLM-written negotiation script; null if too few comps or model unavailable */
  brief: z.string().nullable(),
  mode: z.enum(['llm', 'insufficient']),
});
export type NegotiationResult = z.infer<typeof NegotiationResultSchema>;
