import { z } from 'zod';
import { DealSchema } from './deal.ts';

/**
 * The typed query the LLM compiles free text into (spine step 1) and the
 * deterministic engine executes (spine step 2). Every field optional — an
 * empty spec means "the whole market".
 */
export const QuerySpecSchema = z
  .object({
    city: z.string().min(1).max(60).optional(),
    neighborhood: z.string().min(1).max(60).optional(),
    property_type: z.string().min(1).max(30).optional(),
    rooms_min: z.number().min(0).max(20).optional(),
    rooms_max: z.number().min(0).max(20).optional(),
    price_min: z.number().int().min(0).optional(),
    price_max: z.number().int().min(0).optional(),
    sqm_min: z.number().int().min(0).optional(),
    sqm_max: z.number().int().min(0).optional(),
    year_built_min: z.number().int().min(1800).max(2100).optional(),
    condition: z.string().min(1).max(30).optional(),
    has_safe_room: z.boolean().optional(),
    has_elevator: z.boolean().optional(),
    has_parking: z.boolean().optional(),
    has_balcony: z.boolean().optional(),
    /** only deals from the last N months (by deal_date) */
    months_back: z.number().int().min(1).max(360).optional(),
  })
  .strict();
export type QuerySpec = z.infer<typeof QuerySpecSchema>;

export const QueryAggregatesSchema = z.object({
  count: z.number().int().nonnegative(),
  medianPrice: z.number().nullable(),
  medianPpsqm: z.number().nullable(),
  minPrice: z.number().nullable(),
  maxPrice: z.number().nullable(),
});
export type QueryAggregates = z.infer<typeof QueryAggregatesSchema>;

/** n<5 cells are "not enough data" — a first-class answer, never a guess. */
export const MIN_SAMPLE = 5;

export const QueryResultSchema = z.object({
  spec: QuerySpecSchema,
  aggregates: QueryAggregatesSchema,
  /** newest first, capped by the server */
  deals: z.array(DealSchema),
  totalMatches: z.number().int().nonnegative(),
  enoughData: z.boolean(),
});
export type QueryResult = z.infer<typeof QueryResultSchema>;

export const AskResponseSchema = z.object({
  result: QueryResultSchema,
  /** LLM narration grounded in `result`; null in deterministic/degraded mode */
  narration: z.string().nullable(),
  /** 'llm' = full spine; 'fallback' = keyword parser (מצב מוגבל) */
  mode: z.enum(['llm', 'fallback']),
  citedDealIds: z.array(z.string()),
});
export type AskResponse = z.infer<typeof AskResponseSchema>;

export const NearbySchema = z.object({
  city: z.string().nullable(),
  detectedCity: z.string().nullable(),
  detectedCountry: z.string().nullable(),
  result: QueryResultSchema,
});
export type Nearby = z.infer<typeof NearbySchema>;

export const NeighborhoodStatSchema = z.object({
  city: z.string(),
  neighborhood: z.string().nullable(),
  deals: z.number().int().nonnegative(),
  medianPrice: z.number().nullable(),
  medianPpsqm: z.number().nullable(),
});
export type NeighborhoodStat = z.infer<typeof NeighborhoodStatSchema>;

export const OnePagerSchema = z.object({
  city: z.string(),
  totalDeals: z.number().int().nonnegative(),
  medianPrice: z.number().nullable(),
  medianPpsqm: z.number().nullable(),
  byRooms: z.array(
    z.object({ rooms: z.number(), deals: z.number().int(), medianPrice: z.number().nullable() }),
  ),
  neighborhoods: z.array(NeighborhoodStatSchema),
});
export type OnePager = z.infer<typeof OnePagerSchema>;
