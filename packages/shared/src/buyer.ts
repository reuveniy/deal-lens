import { z } from 'zod';
import { DealSchema } from './deal.ts';
import { QueryResultSchema, QuerySpecSchema } from './query.ts';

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

// ---- Deal-vs-deal duel (#16 for two specific listings) ------------------------

/** Compare two specific deals/listings head to head (each fair-deal-scored). */
export const DealDuelInputSchema = z.object({
  a: FairDealInputSchema,
  b: FairDealInputSchema,
});
export type DealDuelInput = z.infer<typeof DealDuelInputSchema>;

export const DealDuelResultSchema = z.object({
  a: FairDealResultSchema,
  b: FairDealResultSchema,
  /** engine pick: 'a' | 'b' | 'tie' by ₪/sqm vs each area's comp median */
  betterValue: z.enum(['a', 'b', 'tie']),
  verdict: z.string().nullable(), // LLM comparison, grounded (or null)
});
export type DealDuelResult = z.infer<typeof DealDuelResultSchema>;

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

// ---- Comparison duel (#16) ----------------------------------------------------

export const AreaStatsSchema = z.object({
  label: z.string(),
  deals: z.number().int().nonnegative(),
  medianPrice: z.number().nullable(),
  medianPpsqm: z.number().nullable(),
  medianRooms: z.number().nullable(),
  medianSize: z.number().nullable(),
  enoughData: z.boolean(),
});
export type AreaStats = z.infer<typeof AreaStatsSchema>;

export const ComparisonInputSchema = z.object({
  cityA: z.string().min(1).max(60),
  neighborhoodA: z.string().min(1).max(60).optional(),
  cityB: z.string().min(1).max(60),
  neighborhoodB: z.string().min(1).max(60).optional(),
});
export type ComparisonInput = z.infer<typeof ComparisonInputSchema>;

export const ComparisonResultSchema = z.object({
  a: AreaStatsSchema,
  b: AreaStatsSchema,
  verdict: z.string().nullable(),
});
export type ComparisonResult = z.infer<typeof ComparisonResultSchema>;

// ---- Reality check (#7) -------------------------------------------------------

export const RealityInputSchema = z.object({
  budget: z.number().int().min(1),
  city: z.string().min(1).max(60).optional(),
});
export type RealityInput = z.infer<typeof RealityInputSchema>;

export const RealityResultSchema = z.object({
  budget: z.number(),
  affordable: z.number().int().nonnegative(),
  byRooms: z.array(
    z.object({ rooms: z.number(), deals: z.number().int(), medianSize: z.number().nullable() }),
  ),
  medianSize: z.number().nullable(),
  medianPpsqm: z.number().nullable(),
  enoughData: z.boolean(),
});
export type RealityResult = z.infer<typeof RealityResultSchema>;

// ---- Market tutor (#19) & requirement translator (#3) ------------------------

export const TutorQuestionSchema = z.object({
  city: z.string(),
  rooms: z.number(),
  actualMedianPpsqm: z.number(),
  deals: z.number().int(),
  prompt: z.string(), // Hebrew/English question text
});
export type TutorQuestion = z.infer<typeof TutorQuestionSchema>;

export const TutorAnswerSchema = z.object({
  guess: z.number(),
  actual: z.number(),
  errorPct: z.number(),
  verdict: z.enum(['spot_on', 'close', 'off']),
});
export type TutorAnswer = z.infer<typeof TutorAnswerSchema>;

/** One relaxable constraint from a compiled wishlist and what dropping it unlocks. */
export const RequirementTradeoffSchema = z.object({
  field: z.string(), // QuerySpec key, e.g. 'has_elevator' or 'price_max'
  value: z.union([z.string(), z.number(), z.boolean()]),
  matchesWithout: z.number().int(), // total matches if this one constraint is dropped
  unlocked: z.number().int(), // matchesWithout - baseMatches (>= 0)
});
export type RequirementTradeoff = z.infer<typeof RequirementTradeoffSchema>;

export const RequirementResultSchema = z.object({
  spec: QuerySpecSchema, // the compiled wishlist
  result: QueryResultSchema, // deals matching ALL criteria
  baseMatches: z.number().int(), // count matching all criteria
  tradeoffs: z.array(RequirementTradeoffSchema), // per-constraint relaxations, most-unlocking first
  explanation: z.string().nullable(),
});
export type RequirementResult = z.infer<typeof RequirementResultSchema>;
