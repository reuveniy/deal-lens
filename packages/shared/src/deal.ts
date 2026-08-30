import { z } from 'zod';

// The unified deal schema — the columns of data/clean/**/**_clean.csv.
// Numeric fields may be empty in the CSV (NA); they parse to null.

const numeric = z.union([z.number(), z.string(), z.null(), z.undefined()]).transform((v) => {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
});

const text = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((v) => (v === null || v === undefined || v === '' ? null : v));

const boolish = z.union([z.boolean(), z.string(), z.null(), z.undefined()]).transform((v) => {
  if (v === true || v === 'True' || v === 'true') return true;
  if (v === false || v === 'False' || v === 'false') return false;
  return null;
});

export const DealSchema = z.object({
  deal_id: z.string().min(1),
  city: text,
  settlement_code: numeric,
  neighborhood: text,
  street: text,
  property_type: text,
  rooms: numeric,
  size_sqm: numeric,
  floor: numeric,
  total_floors: numeric,
  year_built: numeric,
  condition: text,
  has_elevator: boolish,
  has_parking: boolish,
  has_balcony: boolish,
  has_safe_room: boolish,
  deal_date: text, // ISO YYYY-MM-DD
  price_nis: numeric,
  price_per_sqm: numeric,
  source: text,
  price_per_sqm_calc: numeric,
});

export type Deal = z.infer<typeof DealSchema>;

/** True for rows usable in price statistics (has a price, a size and a date). */
export const isPriceable = (d: Deal): boolean =>
  d.price_nis !== null &&
  d.price_nis > 0 &&
  d.size_sqm !== null &&
  d.size_sqm > 0 &&
  d.deal_date !== null;
