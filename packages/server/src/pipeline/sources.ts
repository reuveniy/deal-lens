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

import type { SourceId } from '@deallens/shared';
import { type YeshuvimRow, normalizeCity, settlementLookups } from '@deallens/shared';
import Papa from 'papaparse';
import type { DealStore } from '../engine/store.ts';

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

export function buildSourcePreview(
  id: SourceId,
  store: DealStore,
  limit: number,
  offset: number,
): SourcePreview {
  const rawDir = path.join(config.dataDir, 'raw');

  if (id === 'deals' || id === 'madlan') {
    const wanted = store.deals.filter((d) =>
      id === 'deals' ? d.deal_id.startsWith('N') : !d.deal_id.startsWith('N'),
    );
    return {
      source: id,
      total: wanted.length,
      offset,
      limit,
      columns: DEAL_COLUMNS,
      rows: wanted.slice(offset, offset + limit).map((d) => ({
        clean: Object.fromEntries(DEAL_COLUMNS.map((c) => [c, (d as Record<string, unknown>)[c]])),
        original: dealOriginals(d.deal_id, store.rawById.get(d.deal_id)),
      })),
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
    return {
      source: id,
      total: entries.length,
      offset,
      limit,
      columns: ['code', 'name', 'normalized_city', 'district', 'population'],
      rows: entries.slice(offset, offset + limit).map((e) => ({
        clean: {
          code: e.code,
          name: String(e.name ?? '').trim(),
          normalized_city: normalizeCity(String(e.name ?? '')),
          district: String(e.district ?? '').trim() || null,
          population: e.population ?? null,
        },
        original: { name: e.name, normalized_city: e.name, district: e.district },
      })),
    };
  }

  // population — the yeshuvim datastore export
  let rows: YeshuvimRow[] = [];
  try {
    rows = parseCsv(path.join(rawDir, 'data.gov.il', 'yeshuvim.csv'));
  } catch {
    // not downloaded yet
  }
  return {
    source: id,
    total: rows.length,
    offset,
    limit,
    columns: ['settlement_code', 'name', 'normalized_city', 'population'],
    rows: rows.slice(offset, offset + limit).map((r) => {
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
    }),
  };
}
