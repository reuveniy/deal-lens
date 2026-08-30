/**
 * Convert every nadlan_*_deals.json (or .csv) under data/raw/nadlan.gov.il/ to
 * the exact structure and dtypes of the madlan clean schema
 * (output: data/clean/nadlan.gov.il/nadlan_*_deals_clean.csv).
 *
 * JSON inputs are preferred: they carry each asset's prevDeals (עסקאות קודמות —
 * earlier sales of the same asset, date + amount only), which become their own
 * deal rows inheriting the asset's physical attributes.
 *
 * Port of convert_nadlan.py.
 */
import fs from 'node:fs';
import path from 'node:path';
import Papa from 'papaparse';
import { raw, clean, SITES } from './paths.ts';

const YESHUVIM = raw(SITES.datagov, 'yeshuvim.csv');

const CLEAN_COLUMNS = [
  'deal_id', 'city', 'neighborhood', 'street', 'property_type', 'rooms',
  'size_sqm', 'floor', 'total_floors', 'year_built', 'condition',
  'has_elevator', 'has_parking', 'has_balcony', 'has_safe_room',
  'deal_date', 'price_nis', 'price_per_sqm', 'source', 'price_per_sqm_calc',
] as const;

// same normalization vocabulary used for the madlan sample (analyze.py)
const CITY_MAP: Record<string, string> = {
  'תל אביב - יפו': 'תל אביב-יפו', 'תל אביב': 'תל אביב-יפו', 'תל אביב יפו': 'תל אביב-יפו',
  'באר-שבע': 'באר שבע',
  'בית-שמש': 'בית שמש',
  'מודיעין מכבים רעות': 'מודיעין-מכבים-רעות', 'מודיעין': 'מודיעין-מכבים-רעות',
};

// nadlan dealNature -> madlan property_type vocabulary; unmapped values pass through
const PROPERTY_TYPE_MAP: Record<string, string> = {
  'דירה בבית קומות': 'דירה',
  'מגורים': 'דירה',
  'דירת גן': 'דירת גן',
  'דירת גג': 'דירת גג',
  "קוטג' דו משפחתי": 'בית פרטי',
  "קוטג' חד משפחתי": 'בית פרטי',
  "קוטג' טורי": 'בית פרטי',
  'בית בודד': 'בית פרטי',
};

const FLOOR_UNITS: Record<string, number> = {
  'ראשונה': 1, 'שניה': 2, 'שנייה': 2, 'שלישית': 3, 'רביעית': 4, 'חמישית': 5,
  'שישית': 6, 'שביעית': 7, 'שמינית': 8, 'תשיעית': 9, 'עשירית': 10,
  'אחת עשרה': 11, 'שתים עשרה': 12, 'שתיים עשרה': 12, 'שלוש עשרה': 13,
  'ארבע עשרה': 14, 'חמש עשרה': 15, 'שש עשרה': 16, 'שבע עשרה': 17,
  'שמונה עשרה': 18, 'תשע עשרה': 19,
};
const FLOOR_TENS: Record<string, number> = {
  'עשרים': 20, 'שלושים': 30, 'ארבעים': 40, 'חמישים': 50,
};
const FLOOR_TEN_UNITS: Record<string, number> = {
  'ואחת': 1, 'ושתיים': 2, 'ושלוש': 3, 'וארבע': 4, 'וחמש': 5,
  'ושש': 6, 'ושבע': 7, 'ושמונה': 8, 'ותשע': 9,
};

/** A single deal row (JSON item or CSV row), plus the derived prev_index. */
type DealRow = Record<string, unknown> & { prev_index: number };

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function loadSettlements(): Map<string, string> {
  const text = stripBom(fs.readFileSync(YESHUVIM, 'utf-8'));
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
  });
  const map = new Map<string, string>();
  for (const row of parsed.data) {
    const sid = (row['סמל_ישוב'] ?? '').trim();
    const name = (row['שם_ישוב'] ?? '').trim();
    map.set(sid, name);
  }
  return map;
}

/** pandas .round(0): round half to even (banker's rounding). */
function roundHalfEven(x: number): number {
  const floor = Math.floor(x);
  const diff = x - floor;
  if (diff < 0.5) return floor;
  if (diff > 0.5) return floor + 1;
  return floor % 2 === 0 ? floor : floor + 1;
}

/** pd.to_numeric(errors="coerce"): number or null. */
function toNum(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return Number.isNaN(v) ? null : v;
  const s = String(v).trim();
  if (s === '') return null;
  const n = Number(s);
  return Number.isNaN(n) ? null : n;
}

/** na_if_zero: numeric, with 0 masked to null. */
function naIfZero(v: unknown): number | null {
  const n = toNum(v);
  if (n === null || n === 0) return null;
  return n;
}

/** Hebrew floor label -> integer (קרקע=0, מרתף=-1, ordinals, 'קומה N'). */
function parseFloor(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  let s = String(v).replace(/[‎‏]/g, '').trim();
  if (!s) return null;
  s = s.split(',')[0].trim(); // 'חמישית, שישית' -> first floor of the unit
  if (s.startsWith('מרתף')) {
    const m = s.match(/-?\d+/);
    return m ? parseInt(m[0], 10) : -1;
  }
  if (s === 'קרקע') return 0;
  const mk = s.match(/^קומה\s*(-?\d+)$/);
  if (mk) return parseInt(mk[1], 10);
  if (/^-?\d+$/.test(s)) return parseInt(s, 10);
  if (s in FLOOR_UNITS) return FLOOR_UNITS[s];
  const parts = s.split(/\s+/);
  if (parts.length && parts[0] in FLOOR_TENS) {
    let n = FLOOR_TENS[parts[0]];
    if (parts.length > 1) n += FLOOR_TEN_UNITS[parts[1]] ?? 0;
    return n;
  }
  return null;
}

/** 'הנורית 8' -> 'הנורית'; junk like '0' -> null. */
function parseStreet(address: unknown): string | null {
  if (address === null || address === undefined) return null;
  let s = String(address).trim();
  if (!s || s === '0') return null;
  s = s.replace(/\s+\d+[א-ת']?$/, '').trim();
  return s || null;
}

/** pd.to_datetime(...).dt.strftime("%Y-%m-%d"); invalid -> null. */
function parseDealDate(v: unknown): string | null {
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

/** Empty/placeholder string values -> null (matches pandas replace of ""/nan/None[/0]). */
function cleanStr(v: unknown, dropZero = false): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  if (s === '' || s === 'nan' || s === 'None') return null;
  if (dropZero && s === '0') return null;
  return s;
}

/** Float64 rendering: integers keep one decimal (8 -> "8.0"), others as-is. */
function fmtFloat(n: number | null): string {
  if (n === null) return '';
  return Number.isInteger(n) ? `${n}.0` : String(n);
}

function fmtInt(n: number | null): string {
  return n === null ? '' : String(n);
}

/**
 * Read a nadlan capture into one row per deal, with prev_index marking the
 * asset's earlier sales (0 = the listed deal, 1.. = prevDeals).
 */
function loadDeals(filePath: string): DealRow[] {
  if (filePath.endsWith('.json')) {
    const items = JSON.parse(fs.readFileSync(filePath, 'utf-8')).items as Record<string, unknown>[];
    const rows: DealRow[] = [];
    for (const it of items) {
      rows.push({ ...it, prev_index: 0 });
      const prevDeals = (it.prevDeals as Record<string, unknown>[] | null) || [];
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
  const text = stripBom(fs.readFileSync(filePath, 'utf-8'));
  const parsed = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    skipEmptyLines: true,
  });
  return parsed.data.map((r) => {
    const pi = 'prevIndex' in r ? toNum(r.prevIndex) : 0;
    return { ...r, prev_index: pi === null ? 0 : Math.trunc(pi) };
  });
}

function convert(filePath: string, settlements: Map<string, string>): Record<string, string>[] {
  const rows = loadDeals(filePath);
  const out: Record<string, string>[] = [];

  for (const df of rows) {
    const sid = String(df.settlmentID).trim();
    const prev = Math.trunc(df.prev_index);

    // deal_id
    const rowId = Math.trunc(Number(df.row_id));
    const dealId = `N${sid}-${String(rowId).padStart(4, '0')}` + (prev ? `-P${prev}` : '');

    // city: settlement-id -> name, then normalization map (na_action="ignore")
    const cityName = settlements.get(sid);
    const city = cityName === undefined ? null : (CITY_MAP[cityName] ?? cityName);

    const neighborhood = cleanStr(df.neighborhoodName, true);
    const street = parseStreet(df.address);

    const ptRaw = cleanStr(df.dealNature);
    const propertyType = ptRaw === null ? null : (PROPERTY_TYPE_MAP[ptRaw] ?? ptRaw);

    const rooms = naIfZero(df.roomNum);

    const sizeRaw = naIfZero(df.assetArea);
    const sizeSqm = sizeRaw === null ? null : roundHalfEven(sizeRaw);

    const floor = parseFloor(df.floor);
    const totalFloors = naIfZero(df.buildingFloors);
    const yearBuilt = naIfZero(df.yearBuilt);

    const dealDate = parseDealDate(df.dealDate);
    const priceNis = naIfZero(df.dealAmount);
    const pricePerSqm = naIfZero(df.priceSM);

    const pricePerSqmCalc =
      priceNis !== null && sizeSqm !== null && sizeSqm !== 0
        ? roundHalfEven(priceNis / sizeSqm)
        : null;

    out.push({
      deal_id: dealId,
      city: city ?? '',
      neighborhood: neighborhood ?? '',
      street: street ?? '',
      property_type: propertyType ?? '',
      rooms: fmtFloat(rooms),
      size_sqm: fmtInt(sizeSqm),
      floor: fmtInt(floor),
      total_floors: fmtInt(totalFloors),
      year_built: fmtInt(yearBuilt),
      condition: '',
      has_elevator: '',
      has_parking: '',
      has_balcony: '',
      has_safe_room: '',
      deal_date: dealDate ?? '',
      price_nis: fmtInt(priceNis),
      price_per_sqm: fmtInt(pricePerSqm),
      source: 'רשות המסים', // nadlan.gov.il republishes tax-authority deals
      price_per_sqm_calc: fmtInt(pricePerSqmCalc),
    });
  }
  return out;
}

function pyList(items: string[]): string {
  return '[' + items.map((c) => `'${c}'`).join(', ') + ']';
}

function main(): void {
  const settlements = loadSettlements();
  const dir = raw(SITES.nadlan);
  const entries = fs.existsSync(dir) ? fs.readdirSync(dir) : [];

  // one input per capture, preferring the JSON (it carries prevDeals)
  const bases = new Map<string, string>(); // base name (no ext) -> input path
  for (const name of entries) {
    if (/^nadlan_.*_deals\.json$/.test(name)) {
      bases.set(name.slice(0, -5), path.join(dir, name));
    }
  }
  for (const name of entries) {
    if (/^nadlan_.*_deals\.csv$/.test(name) && !name.endsWith('_clean.csv')) {
      const base = name.slice(0, -4);
      if (!bases.has(base)) bases.set(base, path.join(dir, name));
    }
  }

  if (bases.size === 0) {
    console.error('no nadlan_*_deals.json/.csv files found');
    process.exit(1);
  }

  const cleanDir = clean(SITES.nadlan);
  fs.mkdirSync(cleanDir, { recursive: true });

  const ptValues = new Set(Object.values(PROPERTY_TYPE_MAP));

  for (const base of [...bases.keys()].sort()) {
    const inputPath = bases.get(base)!;
    const out = convert(inputPath, settlements);
    const outPath = clean(SITES.nadlan, `${base}_clean.csv`);

    // Final pass: trim leading/trailing whitespace from every string cell so no
    // stray source whitespace (yeshuvim names, deal fields) survives into output.
    for (const row of out) {
      for (const key of Object.keys(row)) row[key] = row[key].trim();
    }

    const csv =
      '﻿' + Papa.unparse({ fields: [...CLEAN_COLUMNS], data: out }, { newline: '\n' }) + '\n';
    fs.writeFileSync(outPath, csv, 'utf-8');

    const nPrev = out.filter((r) => r.deal_id.includes('-P')).length;

    // unique non-empty cities, first-appearance order
    const seenCity = new Set<string>();
    const cities: string[] = [];
    for (const r of out) {
      if (r.city !== '' && !seenCity.has(r.city)) {
        seenCity.add(r.city);
        cities.push(r.city);
      }
    }

    // property_type values kept as-is (no madlan equivalent)
    const unmapped = [...new Set(out.map((r) => r.property_type).filter((t) => t !== ''))]
      .filter((t) => !ptValues.has(t))
      .sort();

    console.log(
      `${path.basename(inputPath)} -> ${path.basename(outPath)}: ` +
        `${out.length} rows (${nPrev} prior asset deals), ` +
        `city=${pyList(cities)}`,
    );
    if (unmapped.length) {
      console.log(`  property_type values kept as-is (no madlan equivalent): ${pyList(unmapped)}`);
    }
  }
}

main();
