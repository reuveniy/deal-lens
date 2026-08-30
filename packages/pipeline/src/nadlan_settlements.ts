#!/usr/bin/env -S npx tsx
/*
 * nadlan_settlements.ts
 * ---------------------------------------------------------------------------
 * The official list of Israeli settlements (yeshuvim) from data.gov.il
 * (Population & Immigration Authority). Its `סמל_ישוב` (settlement symbol) is
 * the SAME id nadlan.gov.il uses as `settlmentID` — e.g. 3760 = אורנית / Oranit.
 *
 * Each settlement is also enriched with `population` (total residents) and a
 * six-band age breakdown, joined by `סמל_ישוב` from the Authority's "residents
 * by locality and age group" dataset (resource 64edd0ee-…, continuously updated).
 *
 * Used as a library by fetch_nadlan_deals.ts (--name), and runnable directly:
 *
 *   npx tsx nadlan_settlements.ts                 # list all (code + name + pop)
 *   npx tsx nadlan_settlements.ts אורנית           # search by name (Hebrew/English)
 *   npx tsx nadlan_settlements.ts --refresh        # re-download the cached list
 *   npx tsx nadlan_settlements.ts --resolve אורנית # print just the matched code
 * ---------------------------------------------------------------------------
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { raw } from './paths.ts';

const RESOURCE_ID = '5c78e9fa-c2e2-4771-93ff-7f400a12f7ba';
const API = `https://data.gov.il/api/3/action/datastore_search?resource_id=${RESOURCE_ID}&limit=100000`;
// Downloaded reference data from data.gov.il -> data/raw/data.gov.il/.
const CACHE = raw('data.gov.il', 'settlements.json');

// Population by settlement — Population & Immigration Authority "residents by
// locality and age group", same `סמל_ישוב` key, continuously updated.
const POP_RESOURCE = '64edd0ee-3d5d-43ce-8562-c336c24dbc1f';
const POP_API = `https://data.gov.il/api/3/action/datastore_search?resource_id=${POP_RESOURCE}&limit=100000`;

export interface Population {
  population: number | null;
  age_0_5: number | null;
  age_6_18: number | null;
  age_19_45: number | null;
  age_46_55: number | null;
  age_56_64: number | null;
  age_65_plus: number | null;
}

export interface Settlement extends Partial<Population> {
  code: number;
  name: string;
  name_en: string;
  district: string;
  regional_council: string;
  population: number | null;
}

const clean = (s: unknown): string => (s == null ? '' : String(s).trim());
const num = (v: unknown): number | null => {
  const n = Number(clean(v));
  return Number.isFinite(n) ? n : null;
};

async function fetchPopulation(): Promise<Map<number, Population>> {
  try {
    const res = await fetch(POP_API, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!res.ok) return new Map();
    const json = (await res.json()) as {
      success?: boolean;
      result?: { records: Record<string, unknown>[] };
    };
    if (!json.success || !json.result) return new Map();
    const byCode = new Map<number, Population>();
    for (const r of json.result.records) {
      const code = num(r['סמל_ישוב']);
      if (!code) continue;
      byCode.set(code, {
        population: num(r['סהכ']),
        age_0_5: num(r['גיל_0_5']),
        age_6_18: num(r['גיל_6_18']),
        age_19_45: num(r['גיל_19_45']),
        age_46_55: num(r['גיל_46_55']),
        age_56_64: num(r['גיל_56_64']),
        age_65_plus: num(r['גיל_65_פלוס']),
      });
    }
    return byCode;
  } catch {
    return new Map();
  }
}

async function download(): Promise<Settlement[]> {
  const res = await fetch(API, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error(`data.gov.il returned HTTP ${res.status}`);
  const json = (await res.json()) as {
    success?: boolean;
    result?: { records: Record<string, unknown>[] };
  };
  if (!json.success || !json.result)
    throw new Error('data.gov.il datastore_search returned success=false');
  const pop = await fetchPopulation(); // best-effort; empty map if it fails
  return json.result.records
    .map((r): Settlement => {
      const code = Number(clean(r['סמל_ישוב']));
      return {
        code,
        name: clean(r['שם_ישוב']),
        name_en: clean(r['שם_ישוב_לועזי']),
        district: clean(r['שם_נפה']),
        regional_council: clean(r['שם_מועצה']),
        ...(pop.get(code) ?? { population: null }),
      };
    })
    .filter((s) => s.code && s.name);
}

/** Return the settlements list, from local cache unless forceRefresh. */
export async function loadSettlements({
  forceRefresh = false,
}: { forceRefresh?: boolean } = {}): Promise<Settlement[]> {
  if (!forceRefresh && fs.existsSync(CACHE)) {
    try {
      return JSON.parse(fs.readFileSync(CACHE, 'utf8')) as Settlement[];
    } catch {
      /* fall through and re-download */
    }
  }
  const settlements = await download();
  fs.mkdirSync(path.dirname(CACHE), { recursive: true });
  fs.writeFileSync(CACHE, JSON.stringify(settlements, null, 2));
  return settlements;
}

export interface ResolveResult {
  match: Settlement | { code: number; name: string } | null;
  candidates: Settlement[];
}

/**
 * Resolve a query (settlement code or name) to a settlement record.
 * `match` is set for a numeric code or an unambiguous name; otherwise
 * `candidates` lists the near matches.
 */
export function resolve(query: string, settlements: Settlement[]): ResolveResult {
  const q = clean(query);
  if (/^\d+$/.test(q)) {
    const code = Number(q);
    return {
      match: settlements.find((s) => s.code === code) ?? { code, name: '(unknown)' },
      candidates: [],
    };
  }
  const norm = (s: string): string =>
    s
      .replace(/["'׳״]/g, '')
      .replace(/-/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  const nq = norm(q);
  const exact = settlements.filter(
    (s) => norm(s.name) === nq || (s.name_en && norm(s.name_en) === nq),
  );
  if (exact.length === 1) return { match: exact[0]!, candidates: [] };
  if (exact.length > 1) return { match: null, candidates: exact };
  const starts = settlements.filter(
    (s) => norm(s.name).startsWith(nq) || (s.name_en && norm(s.name_en).startsWith(nq)),
  );
  if (starts.length === 1) return { match: starts[0]!, candidates: [] };
  const includes = settlements.filter(
    (s) => norm(s.name).includes(nq) || (s.name_en && norm(s.name_en).toLowerCase().includes(nq)),
  );
  const pool = starts.length ? starts : includes;
  if (pool.length === 1) return { match: pool[0]!, candidates: [] };
  return { match: null, candidates: pool.slice(0, 25) };
}

// ---- CLI -----------------------------------------------------------------
async function cli(): Promise<void> {
  const argv = process.argv.slice(2);
  const forceRefresh = argv.includes('--refresh');
  const resolveOnly = argv.includes('--resolve');
  const query = argv
    .filter((a) => a !== '--refresh' && a !== '--resolve')
    .join(' ')
    .trim();

  const settlements = await loadSettlements({ forceRefresh });
  if (forceRefresh) console.error(`Cached ${settlements.length} settlements -> ${CACHE}`);

  const popLabel = (s: { population?: number | null }): string =>
    s.population != null ? `  pop ${s.population.toLocaleString('en-US')}` : '';

  if (!query) {
    if (!resolveOnly) {
      settlements.sort((a, b) => a.code - b.code);
      for (const s of settlements)
        console.log(`${String(s.code).padStart(6)}  ${s.name}${popLabel(s)}`);
      console.error(
        `\n${settlements.length} settlements. Search: npx tsx nadlan_settlements.ts <name>`,
      );
    }
    return;
  }

  const { match, candidates } = resolve(query, settlements);
  if (resolveOnly) {
    if (match && match.name !== '(unknown)') {
      console.log(match.code);
      process.exit(0);
    }
    console.error(
      candidates.length
        ? `Ambiguous "${query}" — ${candidates.length} matches.`
        : `No match for "${query}".`,
    );
    process.exit(2);
  }
  if (match && 'name_en' in match) {
    console.log(
      `${match.code}\t${match.name}${match.name_en ? '  (' + match.name_en + ')' : ''}${match.district ? '  · ' + match.district : ''}${popLabel(match)}`,
    );
  } else if (match) {
    console.log(`${match.code}\t${match.name}`);
  } else if (candidates.length) {
    console.error(`"${query}" is ambiguous — ${candidates.length} matches:`);
    for (const s of candidates) console.log(`${String(s.code).padStart(6)}  ${s.name}`);
  } else {
    console.error(`No settlement matches "${query}".`);
    process.exit(2);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  cli().catch((e) => {
    console.error('ERROR', e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
