import { z } from 'zod';
import { DealSchema } from './deal.ts';

// ---- Broker comps report (#2) -------------------------------------------------
// A plain-language property description is compiled (spine step 1) into these
// typed subject attributes; the deterministic engine (step 2) then finds the
// k-nearest closed comparable deals and the LLM writes an appraiser memo that
// cites each comp by deal_id (step 3).

/**
 * The subject property's attributes, extracted from a free-text description.
 * Every field optional — a sparse description still yields whatever comps the
 * known attributes support. Point values (rooms, size_sqm), not ranges: comps
 * are ranked by nearness to the subject, not filtered by a band.
 */
export const CompsAttributesSchema = z
  .object({
    city: z.string().min(1).max(60).optional(),
    neighborhood: z.string().min(1).max(60).optional(),
    property_type: z.string().min(1).max(30).optional(),
    rooms: z.number().min(0).max(20).optional(),
    size_sqm: z.number().int().min(5).max(2000).optional(),
    year_built: z.number().int().min(1800).max(2100).optional(),
    condition: z.string().min(1).max(30).optional(),
    has_safe_room: z.boolean().optional(),
    has_elevator: z.boolean().optional(),
    has_parking: z.boolean().optional(),
    has_balcony: z.boolean().optional(),
  })
  .strict();
export type CompsAttributes = z.infer<typeof CompsAttributesSchema>;

export const BrokerCompsInputSchema = z.object({
  /** free-text property description, any language */
  description: z.string().min(1).max(1000),
});
export type BrokerCompsInput = z.infer<typeof BrokerCompsInputSchema>;

export const BrokerCompsResultSchema = z.object({
  /** the attributes the compile step extracted from the description */
  spec: CompsAttributesSchema,
  /** k-nearest closed comparable deals, newest-tie-broken, localized */
  comps: z.array(DealSchema),
  /** how many candidate comps the city pool held before taking the nearest k */
  compCount: z.number().int().nonnegative(),
  medianPpsqm: z.number().nullable(),
  medianPrice: z.number().nullable(),
  /** medianPpsqm × subject size, when a size was extracted; else null */
  estimatedValue: z.number().nullable(),
  /** appraiser-style memo citing each comp; null when thin or model unavailable */
  memo: z.string().nullable(),
  /** 'llm' = the model compiled the description; 'fallback' = keyword parse (מצב מוגבל) */
  mode: z.enum(['llm', 'fallback']),
  /** at least MIN_SAMPLE comparable deals were found */
  enoughData: z.boolean(),
});
export type BrokerCompsResult = z.infer<typeof BrokerCompsResultSchema>;
