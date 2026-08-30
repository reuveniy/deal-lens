/**
 * nadlan.gov.il capture (raw JSON items) -> unified Deal rows, entirely in
 * memory. Each asset's prevDeals (עסקאות קודמות) become their own deal rows
 * inheriting the asset's physical attributes, ids suffixed -P1/-P2/…
 */
import type { Deal } from '../deal.ts';
import { cleanStr, naIfZero, normalizeCity, roundHalfEven, toNum } from './common.ts';

// nadlan dealNature -> madlan property_type vocabulary; unmapped values pass through
const PROPERTY_TYPE_MAP: Record<string, string> = {
  'דירה בבית קומות': 'דירה',
  מגורים: 'דירה',
  'דירת גן': 'דירת גן',
  'דירת גג': 'דירת גג',
  "קוטג' דו משפחתי": 'בית פרטי',
  "קוטג' חד משפחתי": 'בית פרטי',
  "קוטג' טורי": 'בית פרטי',
  'בית בודד': 'בית פרטי',
};

const FLOOR_UNITS: Record<string, number> = {
  ראשונה: 1,
  שניה: 2,
  שנייה: 2,
  שלישית: 3,
  רביעית: 4,
  חמישית: 5,
  שישית: 6,
  שביעית: 7,
  שמינית: 8,
  תשיעית: 9,
  עשירית: 10,
  'אחת עשרה': 11,
  'שתים עשרה': 12,
  'שתיים עשרה': 12,
  'שלוש עשרה': 13,
  'ארבע עשרה': 14,
  'חמש עשרה': 15,
  'שש עשרה': 16,
  'שבע עשרה': 17,
  'שמונה עשרה': 18,
  'תשע עשרה': 19,
};
const FLOOR_TENS: Record<string, number> = { עשרים: 20, שלושים: 30, ארבעים: 40, חמישים: 50 };
const FLOOR_TEN_UNITS: Record<string, number> = {
  ואחת: 1,
  ושתיים: 2,
  ושלוש: 3,
  וארבע: 4,
  וחמש: 5,
  ושש: 6,
  ושבע: 7,
  ושמונה: 8,
  ותשע: 9,
};

/** Hebrew floor label -> integer (קרקע=0, מרתף=-1, ordinals, 'קומה N'). Total: never throws. */
export function parseFloor(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  let s = String(v).replace(/[‎‏]/g, '').trim();
  if (!s) return null;
  s = (s.split(',')[0] as string).trim();
  if (s.startsWith('מרתף')) {
    const m = s.match(/-?\d+/);
    return m ? Number.parseInt(m[0], 10) : -1;
  }
  if (s === 'קרקע') return 0;
  const mk = s.match(/^קומה\s*(-?\d+)$/);
  if (mk) return Number.parseInt(mk[1] as string, 10);
  if (/^-?\d+$/.test(s)) return Number.parseInt(s, 10);
  const unit = FLOOR_UNITS[s];
  if (unit !== undefined) return unit;
  const parts = s.split(/\s+/);
  const tens = parts[0] !== undefined ? FLOOR_TENS[parts[0]] : undefined;
  if (tens !== undefined) {
    return tens + (parts[1] !== undefined ? (FLOOR_TEN_UNITS[parts[1]] ?? 0) : 0);
  }
  return null;
}

/** 'הנורית 8' -> 'הנורית'; junk like '0' -> null. */
export function parseStreet(address: unknown): string | null {
  if (address === null || address === undefined) return null;
  let s = String(address).trim();
  if (!s || s === '0') return null;
  s = s.replace(/\s+\d+[א-ת']?$/, '').trim();
  return s || null;
}

/** Any parseable date -> YYYY-MM-DD (UTC); invalid -> null. */
export function parseDealDate(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  if (!s) return null;
  const t = Date.parse(s);
  if (Number.isNaN(t)) return null;
  const d = new Date(t);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export type NadlanItem = Record<string, unknown>;

/** Expand raw capture items to one row per deal (prevDeals included). */
export function expandPrevDeals(items: NadlanItem[]): (NadlanItem & { prev_index: number })[] {
  const rows: (NadlanItem & { prev_index: number })[] = [];
  for (const it of items) {
    rows.push({ ...it, prev_index: 0 });
    const prevDeals = (it.prevDeals as Record<string, unknown>[] | null | undefined) ?? [];
    let i = 1;
    for (const prev of prevDeals) {
      rows.push({
        ...it,
        dealDate: prev.dealDate,
        dealAmount: prev.dealAmount,
        priceSM: null,
        prev_index: i,
      });
      i += 1;
    }
  }
  return rows;
}

/**
 * Convert one settlement capture's items to unified deals.
 * `settlements` maps settlement id -> official name.
 */
export function nadlanItemsToDeals(
  items: NadlanItem[],
  settlements: ReadonlyMap<string, string>,
  rawOut?: Map<string, unknown>,
): Deal[] {
  const deals: Deal[] = [];
  for (const row of expandPrevDeals(items)) {
    const sid = String(row.settlmentID ?? '').trim();
    const prev = row.prev_index;
    const rowId = Math.trunc(Number(row.row_id));
    if (!sid || Number.isNaN(rowId)) continue;

    const cityName = settlements.get(sid) ?? null;
    const priceNis = naIfZero(row.dealAmount);
    const sizeRaw = naIfZero(row.assetArea);
    const sizeSqm = sizeRaw === null ? null : roundHalfEven(sizeRaw);

    const dealId = `N${sid}-${String(rowId).padStart(4, '0')}${prev ? `-P${prev}` : ''}`;
    if (rawOut) {
      // the pre-transformation record for THIS row (prev rows carry the prior
      // sale's date/amount; prevDeals list omitted to keep the payload small)
      const { prevDeals: _omit, prev_index: _pi, ...original } = row;
      rawOut.set(dealId, prev ? { ...original, prev_of: rowId } : original);
    }
    deals.push({
      deal_id: dealId,
      city: normalizeCity(cityName),
      settlement_code: toNum(sid),
      neighborhood: cleanStr(row.neighborhoodName, true),
      street: parseStreet(row.address),
      property_type: mapPropertyType(cleanStr(row.dealNature)),
      rooms: naIfZero(row.roomNum),
      size_sqm: sizeSqm,
      floor: parseFloor(row.floor),
      total_floors: naIfZero(row.buildingFloors),
      year_built: naIfZero(row.yearBuilt),
      condition: null,
      has_elevator: null,
      has_parking: null,
      has_balcony: null,
      has_safe_room: null,
      deal_date: parseDealDate(row.dealDate),
      price_nis: priceNis,
      price_per_sqm: naIfZero(row.priceSM),
      source: 'רשות המסים',
      price_per_sqm_calc:
        priceNis !== null && sizeSqm !== null && sizeSqm !== 0
          ? roundHalfEven(priceNis / sizeSqm)
          : null,
    });
  }
  return deals;
}

function mapPropertyType(raw: string | null): string | null {
  if (raw === null) return null;
  return PROPERTY_TYPE_MAP[raw] ?? raw;
}
