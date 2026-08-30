import { z } from 'zod';
import { DealSchema } from './deal.ts';

// ---- Flip screener (#21) ------------------------------------------------------
//
// The yazamim (entrepreneur) flagship. Over the in-memory closed-deal store the
// engine finds deals priced BELOW their area's median ₪/sqm (a proxy for an
// undervalued acquisition), estimates a renovation-to-resale uplift from the
// same area's medians, and scores the gross ROI. The LLM then writes a per-deal
// investment thesis citing the numbers — and refuses ("not enough data") when
// the area sample is thin (n<5). Every figure is engine-computed; the model
// never invents one (spec §3 spine).

export const FlipScreenerInputSchema = z
  .object({
    /** limit the scan to one settlement; omitted = nationwide */
    city: z.string().min(1).max(60).optional(),
    /** only candidates whose purchase price is at most this */
    maxBudget: z.number().int().min(1).optional(),
    /** only opportunities scoring at least this gross ROI, in % */
    minRoiPct: z.number().min(-100).max(500).optional(),
  })
  .strict();
export type FlipScreenerInput = z.infer<typeof FlipScreenerInputSchema>;

/** How the per-opportunity thesis was produced. */
export const FlipThesisModeSchema = z.enum(['llm', 'template', 'insufficient', 'none']);
export type FlipThesisMode = z.infer<typeof FlipThesisModeSchema>;

export const FlipOpportunitySchema = z.object({
  /** the undervalued closed deal treated as the acquisition candidate */
  deal: DealSchema,
  /** the candidate's own ₪/sqm */
  dealPpsqm: z.number(),
  /** the area's median ₪/sqm (city+neighborhood cohort) */
  areaMedianPpsqm: z.number(),
  /** the resale benchmark ₪/sqm: renovated-cohort median when well-sampled, else the area median */
  targetPpsqm: z.number(),
  /** median ₪/sqm of renovated deals in the area, or null when none */
  renovatedMedianPpsqm: z.number().nullable(),
  /** number of renovated comps backing targetPpsqm */
  renovatedSample: z.number().int().nonnegative(),
  /** how far below the area median the candidate sits, in % (>0 = undervalued) */
  discountPct: z.number(),
  /** targetPpsqm × size — estimated post-renovation resale value */
  estResaleValue: z.number(),
  /** estimated renovation cost (per-sqm model) */
  renovationCost: z.number(),
  /** purchase-tax + legal/agent costs off the purchase price */
  transactionCosts: z.number(),
  /** estResaleValue − (purchase + renovation + transaction) */
  estProfit: z.number(),
  /** estProfit / total invested, in % */
  roiPct: z.number(),
  /** priceable deals in the area cohort */
  areaSample: z.number().int().nonnegative(),
  /** areaSample >= 5 — the thesis refuses below this */
  enoughData: z.boolean(),
  /** comparable area deals supporting the numbers */
  comps: z.array(DealSchema),
  /** LLM-written thesis citing the numbers/comps; null when refused or degraded */
  thesis: z.string().nullable(),
  thesisMode: FlipThesisModeSchema,
});
export type FlipOpportunity = z.infer<typeof FlipOpportunitySchema>;

export const FlipScreenerResultSchema = z.object({
  input: FlipScreenerInputSchema,
  /** ranked, capped by the server — enoughData first, then ROI desc */
  opportunities: z.array(FlipOpportunitySchema),
  /** undervalued deals evaluated before the budget/ROI filters */
  candidatesScanned: z.number().int().nonnegative(),
  /** distinct (city, neighborhood) cohorts scanned */
  areasCovered: z.number().int().nonnegative(),
  /** qualifying opportunities before the display cap */
  totalOpportunities: z.number().int().nonnegative(),
});
export type FlipScreenerResult = z.infer<typeof FlipScreenerResultSchema>;

// ---- Equity radar (#22) -------------------------------------------------------
//
// The second yazamim tool. nadlan captures carry each asset's PRIOR sales,
// expanded into deal rows that share the asset's base deal_id with a `-P1/-P2`
// suffix (see transform/nadlan.ts). Grouping every sale of one asset by that
// base id, the engine takes the EARLIEST recorded purchase (price + date),
// estimates the asset's CURRENT value from its area's median ₪/sqm × size, and
// surfaces long-held, high-equity assets as acquisition leads: bought long ago
// at a low price, now worth far more. Every figure is engine-computed; the
// templated thesis only cites them and refuses ("not enough data") on a thin
// area (n<5). Deterministic — no LLM.

export const EquityRadarInputSchema = z
  .object({
    /** limit the scan to one settlement; omitted = nationwide */
    city: z.string().min(1).max(60).optional(),
    /** only assets held at least this many years since their earliest sale */
    minYearsHeld: z.number().min(0).max(80).optional(),
  })
  .strict();
export type EquityRadarInput = z.infer<typeof EquityRadarInputSchema>;

export const EquityLeadSchema = z.object({
  /** the asset's latest/base record — address, size, area (attributes shared across its sales) */
  asset: DealSchema,
  /** the earliest recorded sale of the asset — the "original" purchase */
  originalDeal: DealSchema,
  /** originalDeal.price_nis — the original purchase price */
  originalPrice: z.number(),
  /** calendar year of the original purchase */
  originalYear: z.number().int(),
  /** whole years between the original purchase and today */
  yearsHeld: z.number(),
  /** number of recorded sales of this asset (>= 2 — it has a prior sale) */
  salesCount: z.number().int().min(2),
  /** the area's median ₪/sqm (city+neighborhood cohort) backing the estimate */
  areaMedianPpsqm: z.number(),
  /** areaMedianPpsqm × the asset size — estimated current value */
  estCurrentValue: z.number(),
  /** estCurrentValue − originalPrice — estimated built-up equity */
  equityGain: z.number(),
  /** equityGain / originalPrice, in % */
  gainPct: z.number(),
  /** priceable deals in the area cohort */
  areaSample: z.number().int().nonnegative(),
  /** areaSample >= 5 — the estimate/thesis refuses below this */
  enoughData: z.boolean(),
  /** templated thesis citing the numbers; null when refused (thin area) */
  thesis: z.string().nullable(),
  thesisMode: FlipThesisModeSchema,
});
export type EquityLead = z.infer<typeof EquityLeadSchema>;

export const EquityRadarResultSchema = z.object({
  input: EquityRadarInputSchema,
  /** ranked, capped by the server — enoughData first, then equityGain desc */
  leads: z.array(EquityLeadSchema),
  /** distinct assets carrying a prior-sale history (before filters) */
  assetsWithHistory: z.number().int().nonnegative(),
  /** assets evaluated with a computable estimate before the years/gain filters */
  scanned: z.number().int().nonnegative(),
  /** distinct (city, neighborhood) cohorts touched during the scan */
  areasCovered: z.number().int().nonnegative(),
  /** qualifying leads before the display cap */
  totalLeads: z.number().int().nonnegative(),
});
export type EquityRadarResult = z.infer<typeof EquityRadarResultSchema>;
