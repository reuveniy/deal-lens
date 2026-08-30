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

// ---- Truth-constrained listing writer (#10) ----------------------------------
// A property's *structured* attributes go straight into a deterministic, templated
// generator (no LLM) that writes a polished marketing listing. Every sentence and
// every bullet is backed by a provided attribute — the generator can only phrase
// what it was given, so it can never invent "quiet street", "renovated", or an
// amenity that is false or unknown. Unknown/false amenities are silently omitted,
// never negated into a selling point. This guarantees no fabrication and costs no
// tokens (spec §3: the model never sees data the engine didn't hand it — here the
// model is not involved at all).

/**
 * The property attributes a broker fills in. Every field optional — a sparse
 * property still yields whatever the known attributes support. Amenity booleans
 * are tri-state by omission: `true` = present (may be advertised), `false` or
 * absent = never advertised (never mentioned at all).
 */
export const ListingInputSchema = z
  .object({
    city: z.string().min(1).max(60).optional(),
    neighborhood: z.string().min(1).max(60).optional(),
    property_type: z.string().min(1).max(30).optional(),
    rooms: z.number().min(0).max(20).optional(),
    size_sqm: z.number().int().min(5).max(2000).optional(),
    floor: z.number().int().min(-5).max(200).optional(),
    total_floors: z.number().int().min(0).max(200).optional(),
    year_built: z.number().int().min(1800).max(2100).optional(),
    condition: z.string().min(1).max(30).optional(),
    has_elevator: z.boolean().optional(),
    has_parking: z.boolean().optional(),
    has_balcony: z.boolean().optional(),
    has_safe_room: z.boolean().optional(),
    askingPrice: z.number().int().min(0).max(1_000_000_000).optional(),
  })
  .strict();
export type ListingInput = z.infer<typeof ListingInputSchema>;

export const ListingResultSchema = z.object({
  /** the marketing headline (one line) */
  headline: z.string(),
  /** 2–4 descriptive sentences, each grounded in a provided attribute */
  body: z.array(z.string()),
  /** bulleted feature list — ONLY amenities that are true (never false/unknown) */
  features: z.array(z.string()),
  /** asking-price line, or null when no price was given */
  priceLine: z.string().nullable(),
  /** neutral, attributed area-context line (area median ₪/sqm), or null */
  areaContext: z.string().nullable(),
  /** the full listing assembled as plain text — the copy-to-clipboard payload */
  text: z.string(),
});
export type ListingResult = z.infer<typeof ListingResultSchema>;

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
