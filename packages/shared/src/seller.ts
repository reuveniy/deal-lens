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
