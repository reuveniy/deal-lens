import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import type { SourceInfo } from '@deallens/shared';
import { config } from '../config.ts';

function countCsvRows(file: string): number {
  try {
    const text = readFileSync(file, 'utf8');
    let lines = 0;
    for (let i = 0; i < text.length; i++) if (text[i] === '\n') lines++;
    return Math.max(0, lines - 1); // minus header
  } catch {
    return 0;
  }
}

function countJsonArray(file: string, key?: string): number {
  try {
    const data = JSON.parse(readFileSync(file, 'utf8')) as unknown;
    const arr =
      key && data && typeof data === 'object' ? (data as Record<string, unknown>)[key] : data;
    return Array.isArray(arr) ? arr.length : 0;
  } catch {
    return 0;
  }
}

function newestMtime(files: string[]): string | null {
  let newest = 0;
  for (const f of files) {
    try {
      newest = Math.max(newest, statSync(f).mtimeMs);
    } catch {
      // missing file — skip
    }
  }
  return newest > 0 ? new Date(newest).toISOString() : null;
}

/** Inventory of the source datasets shown (and updatable) in /admin. */
export function listSources(): SourceInfo[] {
  const raw = path.join(config.dataDir, 'raw');
  const nadlanDir = path.join(raw, 'nadlan.gov.il');
  const datagovDir = path.join(raw, 'data.gov.il');

  let dealFiles: string[] = [];
  try {
    dealFiles = readdirSync(nadlanDir)
      .filter((f) => f.endsWith('_deals.json'))
      .map((f) => path.join(nadlanDir, f));
  } catch {
    // no captures yet
  }
  const dealRows = dealFiles.reduce((acc, f) => acc + countJsonArray(f, 'items'), 0);

  const settlementsFile = path.join(datagovDir, 'settlements.json');
  const yeshuvimFile = path.join(datagovDir, 'yeshuvim.csv');

  const madlanFile = path.join(raw, 'madlan', 'madlan_deals_sample.csv');

  return [
    {
      id: 'deals',
      label: 'עסקאות (nadlan.gov.il)',
      rows: dealRows,
      files: dealFiles.length,
      fetchedAt: newestMtime(dealFiles),
      updatable: true,
    },
    {
      id: 'madlan',
      label: 'דגימת מדלן (קובץ האתגר)',
      rows: countCsvRows(madlanFile),
      files: 1,
      fetchedAt: newestMtime([madlanFile]),
      updatable: false,
    },
    {
      id: 'settlements',
      label: 'יישובים (data.gov.il)',
      rows: countJsonArray(settlementsFile),
      files: 1,
      fetchedAt: newestMtime([settlementsFile]),
      updatable: true,
    },
    {
      id: 'population',
      label: 'אוכלוסייה (רשות האוכלוסין)',
      rows: countCsvRows(yeshuvimFile),
      files: 1,
      fetchedAt: newestMtime([yeshuvimFile]),
      updatable: true,
    },
  ];
}

// ---- source preview (admin): cleaned rows + their pre-transformation records --

import type { DataQualityItem, SourceId } from '@deallens/shared';
import {
  type YeshuvimRow,
  cleanDate,
  cleanPrice,
  latinCity,
  normalizeCity,
  translateEnum,
  transliterate,
} from '@deallens/shared';
import Papa from 'papaparse';
import type { DealStore } from '../engine/store.ts';
import { explainAnomaly } from './anomalyExplainer.ts';

export interface SourcePreview {
  source: SourceId;
  total: number;
  offset: number;
  limit: number;
  columns: string[];
  // clean = the loaded in-memory value; original = the pre-transformation value
  // of THAT field in the raw record (only where a source field exists for it)
  rows: { clean: Record<string, unknown>; original: Record<string, unknown> }[];
}

const DEAL_COLUMNS = [
  'deal_id',
  'city',
  'neighborhood',
  'street',
  'property_type',
  'rooms',
  'size_sqm',
  'floor',
  'total_floors',
  'year_built',
  'condition',
  'deal_date',
  'price_nis',
  'price_per_sqm_calc',
  'source',
];

// clean deal column -> the raw nadlan field it was derived from
const NADLAN_FIELD: Record<string, string> = {
  deal_id: 'row_id',
  city: 'settlmentID',
  neighborhood: 'neighborhoodName',
  street: 'address',
  property_type: 'dealNature',
  rooms: 'roomNum',
  size_sqm: 'assetArea',
  floor: 'floor',
  total_floors: 'buildingFloors',
  year_built: 'yearBuilt',
  deal_date: 'dealDate',
  price_nis: 'dealAmount',
  price_per_sqm_calc: 'priceSM',
};

/** original[col] for one deal row, per source shape. */
function dealOriginals(dealId: string, raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object') return {};
  const record = raw as Record<string, unknown>;
  const original: Record<string, unknown> = {};
  if (dealId.startsWith('N')) {
    for (const [col, field] of Object.entries(NADLAN_FIELD)) {
      if (record[field] !== undefined && record[field] !== null) original[col] = record[field];
    }
  } else {
    // madlan sample: same column names, values as the raw CSV strings
    for (const col of DEAL_COLUMNS) {
      if (record[col] !== undefined) original[col] = record[col];
    }
  }
  return original;
}

function parseCsv(file: string): Record<string, string>[] {
  const text = readFileSync(file, 'utf8');
  const stripped = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  return Papa.parse<Record<string, string>>(stripped, { header: true, skipEmptyLines: true }).data;
}

function rowMatches(clean: Record<string, unknown>, q: string): boolean {
  if (q === '') return true;
  const needle = q.toLowerCase();
  return Object.values(clean).some(
    (v) => v !== null && v !== undefined && String(v).toLowerCase().includes(needle),
  );
}

export function buildSourcePreview(
  id: SourceId,
  store: DealStore,
  limit: number,
  offset: number,
  locale: 'he' | 'en' = 'he',
  search = '',
): SourcePreview {
  const rawDir = path.join(config.dataDir, 'raw');

  if (id === 'deals' || id === 'madlan') {
    const wanted = store.deals.filter((d) =>
      id === 'deals' ? d.deal_id.startsWith('N') : !d.deal_id.startsWith('N'),
    );
    const built = wanted.map((d) => {
      const view =
        locale === 'en'
          ? {
              ...d,
              city: latinCity(d.city, store.cityEn),
              neighborhood: transliterate(d.neighborhood),
              street: transliterate(d.street),
              property_type: translateEnum(d.property_type, 'property_type'),
              condition: translateEnum(d.condition, 'condition'),
            }
          : d;
      return {
        clean: Object.fromEntries(
          DEAL_COLUMNS.map((c) => [c, (view as Record<string, unknown>)[c]]),
        ),
        original: dealOriginals(d.deal_id, store.rawById.get(d.deal_id)),
      };
    });
    const filtered = built.filter((r) => rowMatches(r.clean, search));
    return {
      source: id,
      total: filtered.length,
      offset,
      limit,
      columns: DEAL_COLUMNS,
      rows: filtered.slice(offset, offset + limit),
    };
  }

  if (id === 'settlements') {
    let entries: Record<string, unknown>[] = [];
    try {
      entries = JSON.parse(
        readFileSync(path.join(rawDir, 'data.gov.il', 'settlements.json'), 'utf8'),
      ) as Record<string, unknown>[];
    } catch {
      // no cache yet
    }
    const built = entries.map((e) => ({
      clean: {
        code: e.code,
        name: String(e.name ?? '').trim(),
        normalized_city: normalizeCity(String(e.name ?? '')),
        district: String(e.district ?? '').trim() || null,
        population: e.population ?? null,
      },
      original: { name: e.name, normalized_city: e.name, district: e.district },
    }));
    const filtered = built.filter((r) => rowMatches(r.clean, search));
    return {
      source: id,
      total: filtered.length,
      offset,
      limit,
      columns: ['code', 'name', 'normalized_city', 'district', 'population'],
      rows: filtered.slice(offset, offset + limit),
    };
  }

  // population — the yeshuvim datastore export
  let rows: YeshuvimRow[] = [];
  try {
    rows = parseCsv(path.join(rawDir, 'data.gov.il', 'yeshuvim.csv'));
  } catch {
    // not downloaded yet
  }
  const built = rows.map((r) => {
    const name = (r['שם_ישוב'] ?? '').trim();
    const normalized = normalizeCity(name);
    return {
      clean: {
        settlement_code: (r['סמל_ישוב'] ?? '').trim(),
        name,
        normalized_city: normalized,
        population: (r['סהכ'] ?? '').trim() || null,
      },
      original: {
        settlement_code: r['סמל_ישוב'],
        name: r['שם_ישוב'],
        normalized_city: r['שם_ישוב'],
        population: r['סהכ'],
      },
    };
  });
  const filtered = built.filter((r) => rowMatches(r.clean, search));
  return {
    source: id,
    total: filtered.length,
    offset,
    limit,
    columns: ['settlement_code', 'name', 'normalized_city', 'population'],
    rows: filtered.slice(offset, offset + limit),
  };
}

// ---- madlan raw-file data quality (admin dashboard) ---------------------------

const BOOL_VOCAB = new Set(['true', 'false', 'yes', 'no', '1', '0', 'כן', 'לא', '', 'nan']);
const BOOL_COLUMNS = ['has_elevator', 'has_parking', 'has_balcony', 'has_safe_room'] as const;

/** Anomaly counts in the raw madlan sample. Only non-zero items are returned. */
export function madlanQuality(): DataQualityItem[] {
  let rows: Record<string, string>[] = [];
  try {
    rows = parseCsv(path.join(config.dataDir, 'raw', 'madlan', 'madlan_deals_sample.csv'));
  } catch {
    return [];
  }

  let emptyDealId = 0;
  let emptyCity = 0;
  let nonBoolean = 0;
  let badDates = 0;
  let badPrices = 0;
  const idCounts = new Map<string, number>();
  const exactRows = new Map<string, number>();

  for (const r of rows) {
    const id = (r.deal_id ?? '').trim();
    if (!id) emptyDealId++;
    else idCounts.set(id, (idCounts.get(id) ?? 0) + 1);

    const rowKey = JSON.stringify(r);
    exactRows.set(rowKey, (exactRows.get(rowKey) ?? 0) + 1);

    if (!(r.city ?? '').trim()) emptyCity++;

    for (const col of BOOL_COLUMNS) {
      const v = (r[col] ?? '').trim().toLowerCase();
      if (!BOOL_VOCAB.has(v)) nonBoolean++;
    }

    const date = (r.deal_date ?? '').trim();
    if (date && cleanDate(date) === null) badDates++;

    const price = (r.price_nis ?? '').trim();
    if (price && cleanPrice(price) === null) badPrices++;
  }

  const duplicateIds = [...idCounts.values()].reduce((a, n) => a + Math.max(0, n - 1), 0);
  const exactDuplicates = [...exactRows.values()].reduce((a, n) => a + Math.max(0, n - 1), 0);

  const items: DataQualityItem[] = [];
  const add = (id: string, label: string, count: number): void => {
    // Anomaly explainer (#5): attach the deterministic classification + rationale
    // for every flagged type — no LLM call, the verdict of a known rule is fixed.
    if (count > 0) items.push({ id, label, count, ...explainAnomaly(id, count) });
  };
  add('empty_deal_id', 'שורות ללא deal_id', emptyDealId);
  add('duplicate_deal_id', 'שורות עם deal_id כפול', duplicateIds);
  add('exact_duplicate_rows', 'שורות כפולות במדויק', exactDuplicates);
  add('empty_city', 'שורות ללא עיר', emptyCity);
  add('non_boolean_flags', 'ערכים לא-בוליאניים בעמודות has_*', nonBoolean);
  add('unparseable_dates', 'תאריכים שלא ניתן לפענח', badDates);
  add('unparseable_prices', 'מחירים שלא ניתן לפענח', badPrices);
  return items;
}
