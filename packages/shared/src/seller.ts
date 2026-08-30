import { z } from 'zod';
import { DealSchema } from './deal.ts';

// ---- Pricing memo (#8) — the seller flagship ---------------------------------
//
// A seller describes a property; the deterministic AVM engine (engine/seller.ts,
// a hedonic model over the in-memory deal store, ported from pipeline/avm.ts)
// returns a point estimate + a confidence band, and the LLM writes a
// justification memo whose assertiveness is sized to the band width. The model
// never invents a number — every ₪ it states comes from the grounded context.

/** The five condition grades, ranked worst→best (ported from avm.ts). */
export const CONDITION_RANK: Record<string, number> = {
  'דורש שיפוץ': 0,
  שמור: 1,
  'במצב טוב': 2,
  משופץ: 3,
  'חדש מקבלן': 4,
};

export const PricingInputSchema = z.object({
  city: z.string().min(1).max(60),
  neighborhood: z.string().min(1).max(60).optional(),
  rooms: z.number().min(0).max(20).optional(),
  size_sqm: z.number().int().min(5).max(2000),
  condition: z.string().min(1).max(30).optional(),
  year_built: z.number().int().min(1800).max(2100).optional(),
  floor: z.number().int().min(0).max(200).optional(),
  has_elevator: z.boolean().optional(),
  has_parking: z.boolean().optional(),
  has_balcony: z.boolean().optional(),
  has_safe_room: z.boolean().optional(),
});
export type PricingInput = z.infer<typeof PricingInputSchema>;

/** Band-width buckets that drive how assertive the memo is allowed to be. */
export const PricingConfidenceSchema = z.enum(['tight', 'moderate', 'wide']);
export type PricingConfidence = z.infer<typeof PricingConfidenceSchema>;

/** Which comp pool the estimate was anchored on. */
export const PricingScopeSchema = z.enum(['neighborhood', 'city', 'none']);
export type PricingScope = z.infer<typeof PricingScopeSchema>;

// ---- Yearly retrospective (#9) -----------------------------------------------
//
// For a chosen city the engine computes per-year market stats over the years
// present in the data (median ₪/sqm, median price, deal volume) and derives a
// trend (rising / falling / flat, % change in median ₪/sqm across the counted
// span). A deterministic, templated narrative summarizes it — no LLM, no tokens.
// A year only "counts" toward the trend once it clears the sample floor
// (MIN_SAMPLE priceable deals); a city with fewer than two counted years
// refuses ("not enough data") rather than draw a line through noise.

export const RetrospectiveInputSchema = z.object({ city: z.string().min(1).max(60) }).strict();
export type RetrospectiveInput = z.infer<typeof RetrospectiveInputSchema>;

export const RetroYearSchema = z.object({
  year: z.number().int(),
  /** priceable deals closed that year */
  deals: z.number().int().nonnegative(),
  medianPrice: z.number().nullable(),
  medianPpsqm: z.number().nullable(),
  /** deals >= MIN_SAMPLE — only counted years feed the trend line */
  enoughData: z.boolean(),
});
export type RetroYear = z.infer<typeof RetroYearSchema>;

export const RetroDirectionSchema = z.enum(['rising', 'falling', 'flat']);
export type RetroDirection = z.infer<typeof RetroDirectionSchema>;

export const RetrospectiveResultSchema = z.object({
  city: z.string(),
  /** every year present in the data, ascending */
  years: z.array(RetroYearSchema),
  /** priceable deals across all years */
  totalDeals: z.number().int().nonnegative(),
  /** years that cleared the sample floor */
  countedYears: z.number().int().nonnegative(),
  /** first / last counted year and their median ₪/sqm (the trend endpoints) */
  firstYear: z.number().int().nullable(),
  lastYear: z.number().int().nullable(),
  firstPpsqm: z.number().nullable(),
  lastPpsqm: z.number().nullable(),
  /** % change in median ₪/sqm across the counted span (last vs first) */
  changePct: z.number().nullable(),
  direction: RetroDirectionSchema.nullable(),
  /** counted year with the highest median ₪/sqm */
  peakYear: z.number().int().nullable(),
  /** >= 2 counted years — the trend refuses below this */
  enoughData: z.boolean(),
  /** deterministic templated narrative; null when refused */
  narrative: z.string().nullable(),
  mode: z.enum(['ok', 'insufficient']),
});
export type RetrospectiveResult = z.infer<typeof RetrospectiveResultSchema>;

// ---- Renovation arbitrage (#13) ----------------------------------------------
//
// For a chosen city (+ optional rooms) the engine estimates what renovation adds
// by comparing the renovated cohort (משופץ / חדש מקבלן) median ₪/sqm against the
// unrenovated cohort (דורש שיפוץ / שמור / במצב טוב) median — a ₪/sqm gap and a %
// uplift, plus the ₪ it adds to a typical-size home. Only rows carrying a
// condition value count; either cohort thinner than MIN_SAMPLE refuses honestly.

export const RenovationInputSchema = z
  .object({
    city: z.string().min(1).max(60),
    rooms: z.number().min(0).max(20).optional(),
  })
  .strict();
export type RenovationInput = z.infer<typeof RenovationInputSchema>;

export const RenovationResultSchema = z.object({
  city: z.string(),
  rooms: z.number().nullable(),
  renovatedCount: z.number().int().nonnegative(),
  unrenovatedCount: z.number().int().nonnegative(),
  renovatedMedianPpsqm: z.number().nullable(),
  unrenovatedMedianPpsqm: z.number().nullable(),
  /** renovated − unrenovated median ₪/sqm (the gap) */
  upliftPpsqm: z.number().nullable(),
  /** gap as a % of the unrenovated median */
  upliftPct: z.number().nullable(),
  /** median size (sqm) of the unrenovated cohort — the "typical home" */
  medianSize: z.number().nullable(),
  /** upliftPpsqm × medianSize — ₪ renovation adds to a typical home */
  exampleUplift: z.number().nullable(),
  sampleRenovated: z.array(DealSchema),
  sampleUnrenovated: z.array(DealSchema),
  /** both cohorts >= MIN_SAMPLE */
  enoughData: z.boolean(),
  /** deterministic templated interpretation; null when refused */
  narrative: z.string().nullable(),
  mode: z.enum(['ok', 'insufficient']),
});
export type RenovationResult = z.infer<typeof RenovationResultSchema>;

export const PricingResultSchema = z.object({
  /** point estimate ₪ (null when not enough comparable data) */
  estimate: z.number().nullable(),
  /** confidence-band bounds ₪ (P10 / P90 of local dispersion, applied to point) */
  low: z.number().nullable(),
  high: z.number().nullable(),
  /** hedonic-adjusted ₪/sqm behind the estimate */
  pointPpsqm: z.number().nullable(),
  /** raw comp-pool median ₪/sqm, before hedonic adjustments */
  compMedianPpsqm: z.number().nullable(),
  /** (high - low) / estimate — the band width the memo tone is sized to */
  bandWidthPct: z.number().nullable(),
  confidence: PricingConfidenceSchema,
  comps: z.number().int().nonnegative(),
  compScope: PricingScopeSchema,
  enoughData: z.boolean(),
  compSample: z.array(DealSchema),
  /** LLM-written justification memo; null in deterministic/degraded mode */
  memo: z.string().nullable(),
  /** 'llm' = memo generated; 'deterministic' = enough data, no memo; 'insufficient' = n<5 */
  mode: z.enum(['llm', 'deterministic', 'insufficient']),
});
export type PricingResult = z.infer<typeof PricingResultSchema>;
