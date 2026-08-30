/**
 * Download the official localities (yeshuvim) list from data.gov.il, enriched
 * with population.
 *
 * Two data.gov.il datasets are combined, both keyed by `סמל_ישוב` (the same
 * settlement code nadlan.gov.il uses as `settlmentID`):
 *
 *   - localities  (names, district, regional council) — resource 5c78e9fa-…
 *   - residents by locality & age group (total population + six age bands) —
 *     resource 64edd0ee-…, continuously updated
 *
 * The direct file URLs sit behind an AWS WAF browser challenge (empty body /
 * 202 / rotating filenames), so this script uses the CKAN datastore API, which
 * serves the same resources, and builds the CSV from it. Each locality row gets
 * the population columns appended (blank when a locality is absent from the
 * residents dataset).
 *
 * Usage: npx tsx download_yeshuvim.ts [output_path]
 * Default output: data/raw/data.gov.il/yeshuvim.csv
 */

import { mkdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import Papa from 'papaparse';

import { raw } from './paths.ts';

const LOCALITIES_RESOURCE = '5c78e9fa-c2e2-4771-93ff-7f400a12f7ba';
const POPULATION_RESOURCE = '64edd0ee-3d5d-43ce-8562-c336c24dbc1f';
const API_URL = 'https://data.gov.il/api/3/action/datastore_search';
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) datagov-download/1.0',
};
const PAGE_SIZE = 10_000;

const CODE_FIELD = 'סמל_ישוב';
// population columns pulled from the residents dataset and appended to each row
const POPULATION_FIELDS = [
  'סהכ',
  'גיל_0_5',
  'גיל_6_18',
  'גיל_19_45',
  'גיל_46_55',
  'גיל_56_64',
  'גיל_65_פלוס',
];

type Record_ = { [key: string]: unknown };

interface DatastoreResult {
  fields: { id: string }[];
  records: Record_[];
  total: number;
}

interface DatastorePayload {
  success?: boolean;
  result: DatastoreResult;
}

function die(message: string): never {
  console.error(message);
  process.exit(1);
}

/** Codes arrive with trailing spaces in one dataset and as ints in the other. */
function normalizeCode(value: unknown): string {
  const text = String(value ?? '').trim();
  return text.replace(/^0+/, '') || '0'; // so "03760" and 3760 collide on the same key
}

async function fetchRecords(resourceId: string): Promise<[string[], Record_[]]> {
  let fields: string[] = [];
  const records: Record_[] = [];
  let offset = 0;
  while (true) {
    const query = new URLSearchParams({
      resource_id: resourceId,
      limit: String(PAGE_SIZE),
      offset: String(offset),
    });
    const response = await fetch(`${API_URL}?${query}`, { headers: HEADERS });
    const payload = (await response.json()) as DatastorePayload;
    if (!payload.success) {
      die(`datastore API error for ${resourceId}: ${JSON.stringify(payload)}`);
    }
    const result = payload.result;
    if (fields.length === 0) {
      fields = result.fields.map((f) => f.id).filter((id) => id !== '_id');
    }
    const page = result.records;
    records.push(...page);
    offset += page.length;
    if (page.length === 0 || offset >= result.total) {
      return [fields, records];
    }
  }
}

/** Return {normalized code: {population column: value}}. Best-effort. */
async function populationByCode(): Promise<Map<string, Record_>> {
  let records: Record_[];
  try {
    [, records] = await fetchRecords(POPULATION_RESOURCE);
  } catch (error) {
    console.error(`population fetch failed (${error}); writing localities without it`);
    return new Map();
  }
  const table = new Map<string, Record_>();
  for (const row of records) {
    const code = normalizeCode(row[CODE_FIELD] ?? '');
    if (code && code !== '0') {
      const entry: Record_ = {};
      for (const col of POPULATION_FIELDS) {
        entry[col] = row[col];
      }
      table.set(code, entry);
    }
  }
  return table;
}

async function writeCsv(dest: string, fields: string[], records: Record_[]): Promise<void> {
  const tmp = `${dest}.part`;
  // Prepend a BOM so Excel opens the Hebrew columns correctly.
  const csv = '﻿' + Papa.unparse({ fields, data: records });
  await writeFile(tmp, csv, 'utf-8');
  await rename(tmp, dest);
}

async function main(): Promise<void> {
  const dest = process.argv[2] ?? raw('data.gov.il', 'yeshuvim.csv');
  await mkdir(path.dirname(dest), { recursive: true });

  let [fields, records] = await fetchRecords(LOCALITIES_RESOURCE);
  if (records.length === 0) {
    die('datastore API returned no localities — refusing to write an empty file');
  }

  const population = await populationByCode();
  let matched = 0;
  for (const row of records) {
    const pop = population.get(normalizeCode(row[CODE_FIELD] ?? ''));
    if (pop) {
      matched += 1;
    }
    for (const col of POPULATION_FIELDS) {
      row[col] = pop ? (pop[col] ?? '') : '';
    }
  }

  fields = [...fields, ...POPULATION_FIELDS.filter((c) => !fields.includes(c))];
  await writeCsv(dest, fields, records);
  const n = records.length.toLocaleString('en-US');
  const m = matched.toLocaleString('en-US');
  console.log(
    `saved ${dest} (${n} localities, ${m} with population, ` +
      `${fields.length} columns, via datastore API)`,
  );
}

main();
