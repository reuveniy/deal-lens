/**
 * The (deliberately messy) madlan deals sample -> unified Deal rows, entirely
 * in memory. Ported from the pipeline's analyze cleaning pass: mixed boolean
 * vocab, ₪/comma prices, four date formats, city aliases, duplicate rows.
 */
import type { Deal } from '../deal.ts';
import { naIfZero, normalizeCity, roundHalfEven, toNum } from './common.ts';

const TRUE_SET = new Set(['true', 'yes', '1', 'כן']);
const FALSE_SET = new Set(['false', 'no', '0', 'לא']);

export const toBool = (v: string | undefined): boolean | null => {
  if (v === undefined) return null;
  const s = v.trim().toLowerCase();
  if (s === '' || s === 'nan') return null;
  return TRUE_SET.has(s) ? true : FALSE_SET.has(s) ? false : null;
};

export const cleanPrice = (v: string | undefined): number | null => {
  if (v === undefined) return null;
  const s = v.replace(/[₪,\s]/g, '');
  if (s === '' || s.toLowerCase() === 'nan') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

export const cleanRooms = (v: string | undefined): number | null => {
  if (v === undefined) return null;
  const m = v.match(/[\d.]+/);
  if (!m) return null;
  const n = Number.parseFloat(m[0]);
  return Number.isFinite(n) ? n : null;
};

const strField = (v: string | undefined): string | null => {
  if (v === undefined) return null;
  const s = v.trim();
  return s === '' || s === 'nan' ? null : s;
};

const MONTHS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

export const cleanDate = (v: string | undefined): string | null => {
  if (v === undefined) return null;
  const s = v.trim();
  if (s === '' || s.toLowerCase() === 'nan') return null;
  const fmt = (y: number, mo: number, d: number) =>
    `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return fmt(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const slash = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (slash) return fmt(Number(slash[3]), Number(slash[2]), Number(slash[1]));
  const dotted = s.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (dotted) return fmt(Number(dotted[3]), Number(dotted[2]), Number(dotted[1]));
  const monthly = s.match(/^([A-Za-z]{3})\s+(\d{4})$/);
  if (monthly) {
    const mo = MONTHS[(monthly[1] as string).toLowerCase()];
    if (mo) return fmt(Number(monthly[2]), mo, 1);
  }
  return null;
};

export type MadlanRow = Record<string, string | undefined>;

/**
 * Clean + dedupe the madlan sample rows.
 * `cityToCode` (optional) maps a *normalized* city name to its settlement code.
 */
export function madlanRowsToDeals(
  rows: MadlanRow[],
  cityToCode?: ReadonlyMap<string, number>,
  rawOut?: Map<string, unknown>,
): Deal[] {
  const cleaned: Deal[] = [];
  for (const r of rows) {
    const dealId = (r.deal_id ?? '').trim();
    if (!dealId) continue;
    if (rawOut && !rawOut.has(dealId)) rawOut.set(dealId, r);
    const priceNis = cleanPrice(r.price_nis);
    const sizeSqm = naIfZero(r.size_sqm);
    const city = normalizeCity(strField(r.city));
    cleaned.push({
      deal_id: dealId,
      city,
      settlement_code: city !== null ? (cityToCode?.get(city) ?? null) : null,
      neighborhood: strField(r.neighborhood),
      street: strField(r.street),
      property_type: strField(r.property_type),
      rooms: cleanRooms(r.rooms),
      size_sqm: sizeSqm,
      floor: toNum(r.floor),
      total_floors: toNum(r.total_floors),
      year_built: toNum(r.year_built),
      condition: strField(r.condition),
      has_elevator: toBool(r.has_elevator),
      has_parking: toBool(r.has_parking),
      has_balcony: toBool(r.has_balcony),
      has_safe_room: toBool(r.has_safe_room),
      deal_date: cleanDate(r.deal_date),
      price_nis: priceNis,
      price_per_sqm: toNum(r.price_per_sqm),
      source: strField(r.source),
      price_per_sqm_calc:
        priceNis !== null && sizeSqm !== null && sizeSqm !== 0
          ? roundHalfEven(priceNis / sizeSqm)
          : null,
    });
  }

  // drop exact duplicates, then keep the first row per deal_id (conflicts exist in the sample)
  const seenExact = new Set<string>();
  const seenId = new Set<string>();
  const out: Deal[] = [];
  for (const d of cleaned) {
    const exact = JSON.stringify(d);
    if (seenExact.has(exact)) continue;
    seenExact.add(exact);
    if (seenId.has(d.deal_id)) continue;
    seenId.add(d.deal_id);
    out.push(d);
  }
  return out;
}

export type YeshuvimRow = Record<string, string | undefined>;

/**
 * yeshuvim.csv rows -> (settlement id -> name), (normalized name -> code), and
 * (normalized Hebrew city -> official Latin name).
 */
export function settlementLookups(rows: YeshuvimRow[]): {
  idToName: Map<string, string>;
  cityToCode: Map<string, number>;
  cityEn: Map<string, string>;
} {
  const idToName = new Map<string, string>();
  const cityToCode = new Map<string, number>();
  const cityEn = new Map<string, string>();
  const titleCase = (s: string): string =>
    s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
  for (const row of rows) {
    const sid = (row['סמל_ישוב'] ?? '').trim();
    const name = (row['שם_ישוב'] ?? '').trim();
    if (!sid || !name) continue;
    idToName.set(sid, name);
    const normalized = normalizeCity(name);
    const code = Number(sid);
    if (normalized !== null && Number.isFinite(code)) cityToCode.set(normalized, code);
    const latin = (row['שם_ישוב_לועזי'] ?? '').trim();
    if (normalized !== null && latin) cityEn.set(normalized, titleCase(latin));
  }
  return { idToName, cityToCode, cityEn };
}
