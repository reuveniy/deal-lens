#!/usr/bin/env -S npx tsx
/*
 * fetch_schools.ts
 * ---------------------------------------------------------------------------
 * Education institutions from data.gov.il (Ministry of Education), for the
 * buyer "nearest schools" feature. Two datasets, joined later in memory by the
 * institution symbol (סמל מוסד = SEMEL_MOSAD):
 *
 *   - mosdot       (5548fd63-…): characteristics — name, settlement, and the
 *                  grade span (משכבה / עד שכבה) we classify into daycare /
 *                  elementary / middle / high.
 *   - coordinates  (5c5d6bb0-…): per-institution location. UTM_X / UTM_Y are
 *                  lon / lat (WGS84); RAMAT_DIYUK_MIKUM is the location accuracy.
 *
 * Only RAW data is persisted (spec §7) — the join + stage classification run in
 * memory at load time (packages/shared/src/transform/schools.ts).
 *
 *   npx tsx fetch_schools.ts            # download both (skips if cached)
 *   npx tsx fetch_schools.ts --refresh  # force re-download
 * ---------------------------------------------------------------------------
 */

import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { raw } from './paths.ts';

const MOSDOT_RESOURCE = '5548fd63-5868-4053-ad81-98caddc5e232';
const COORDS_RESOURCE = '5c5d6bb0-755d-470d-84b6-d7dd3135ba9c';

// mosdot carries one row per (school, year); we keep only the fields we use and
// only the latest year per סמל מוסד — the full multi-year file is ~90MB.
const MOSDOT_FIELDS = ['סמל מוסד', 'שם מוסד', 'שם ישוב', 'סוג חינוך מוסד', 'משכבה', 'עד שכבה', 'שנה'];
const COORDS_FIELDS = ['SEMEL_MOSAD', 'SHEM_MOSAD', 'UTM_X', 'UTM_Y', 'RAMAT_DIYUK_MIKUM'];

export const MOSDOT_CACHE = raw('data.gov.il', 'schools_mosdot.json');
export const COORDS_CACHE = raw('data.gov.il', 'schools_coordinates.json');

/** Page through a datastore resource, projecting only `fields`. */
async function fetchRecords(id: string, fields: string[]): Promise<Record<string, unknown>[]> {
  const out: Record<string, unknown>[] = [];
  const PAGE = 32000;
  for (let offset = 0; ; offset += PAGE) {
    const url =
      `https://data.gov.il/api/3/action/datastore_search?resource_id=${id}` +
      `&limit=${PAGE}&offset=${offset}&fields=${encodeURIComponent(fields.join(','))}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`data.gov.il ${res.status}`);
    const body = (await res.json()) as { result?: { records?: Record<string, unknown>[] } };
    const page = body.result?.records ?? [];
    out.push(...page);
    if (page.length < PAGE) break;
  }
  return out;
}

/** Keep only the newest row per school symbol (mosdot is one row per year). */
function latestPerSchool(records: Record<string, unknown>[]): Record<string, unknown>[] {
  const byId = new Map<string, Record<string, unknown>>();
  for (const r of records) {
    const id = String(r['סמל מוסד'] ?? '');
    const year = Number(r['שנה'] ?? 0);
    const prev = byId.get(id);
    if (!prev || year >= Number(prev['שנה'] ?? 0)) byId.set(id, r);
  }
  return [...byId.values()];
}

export async function fetchSchools(refresh = false): Promise<void> {
  fs.mkdirSync(raw('data.gov.il'), { recursive: true });

  if (refresh || !fs.existsSync(MOSDOT_CACHE)) {
    const all = await fetchRecords(MOSDOT_RESOURCE, MOSDOT_FIELDS);
    const latest = latestPerSchool(all);
    fs.writeFileSync(MOSDOT_CACHE, JSON.stringify(latest));
    console.log(`mosdot: ${all.length} rows -> ${latest.length} schools -> ${MOSDOT_CACHE}`);
  } else {
    console.log(`mosdot: cached (${MOSDOT_CACHE})`);
  }

  if (refresh || !fs.existsSync(COORDS_CACHE)) {
    const coords = await fetchRecords(COORDS_RESOURCE, COORDS_FIELDS);
    fs.writeFileSync(COORDS_CACHE, JSON.stringify(coords));
    console.log(`coordinates: ${coords.length} records -> ${COORDS_CACHE}`);
  } else {
    console.log(`coordinates: cached (${COORDS_CACHE})`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await fetchSchools(process.argv.includes('--refresh'));
}
