import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import {
  type Deal,
  DealSchema,
  type MadlanRow,
  type NadlanItem,
  type RatePoint,
  type School,
  type YeshuvimRow,
  buildSchools,
  isPriceable,
  madlanRowsToDeals,
  nadlanItemsToDeals,
  settlementLookups,
} from '@deallens/shared';
import Papa from 'papaparse';
import { median } from './stats.ts';

export interface AreaRollup {
  city: string;
  neighborhood: string | null;
  deals: number;
  medianPrice: number | null;
  medianPpsqm: number | null;
}

/**
 * The immutable in-memory dataset: a deals array plus precomputed indexes.
 * Built once from the raw sources (transformed in memory); replaced wholesale (atomic
 * swap in StoreHolder) — readers never observe a partially built dataset.
 */
export class DealStore {
  readonly deals: readonly Deal[];
  readonly byCity: ReadonlyMap<string, readonly Deal[]>;
  readonly rollups: readonly AreaRollup[];
  readonly builtAt: string;
  /** deal_id -> the pre-transformation source record (for admin previews). */
  readonly rawById: ReadonlyMap<string, unknown>;
  /** normalized Hebrew city -> official Latin name (for the English UI). */
  readonly cityEn: ReadonlyMap<string, string>;
  /** all education institutions (with lon/lat), for nearest-schools lookups. */
  readonly schools: readonly School[];
  /** "<city>|<street>" -> geocoded lon/lat for placing deals on the map. */
  readonly geocode: ReadonlyMap<string, { lat: number; lon: number }>;
  /** Bank-of-Israel policy-rate change-points (ascending), for the refi radar. */
  readonly boiRates: readonly RatePoint[];

  constructor(
    deals: Deal[],
    rawById: ReadonlyMap<string, unknown> = new Map(),
    cityEn: ReadonlyMap<string, string> = new Map(),
    schools: readonly School[] = [],
    geocode: ReadonlyMap<string, { lat: number; lon: number }> = new Map(),
    boiRates: readonly RatePoint[] = [],
  ) {
    this.deals = deals;
    this.rawById = rawById;
    this.cityEn = cityEn;
    this.schools = schools;
    this.geocode = geocode;
    this.boiRates = boiRates;
    this.builtAt = new Date().toISOString();

    const byCity = new Map<string, Deal[]>();
    for (const d of deals) {
      if (!d.city) continue;
      let list = byCity.get(d.city);
      if (!list) {
        list = [];
        byCity.set(d.city, list);
      }
      list.push(d);
    }
    this.byCity = byCity;

    const byArea = new Map<string, Deal[]>();
    for (const d of deals) {
      if (!d.city) continue;
      const key = `${d.city}\u0000${d.neighborhood ?? ''}`;
      let list = byArea.get(key);
      if (!list) {
        list = [];
        byArea.set(key, list);
      }
      list.push(d);
    }
    this.rollups = [...byArea.entries()].map(([key, list]) => {
      const [city, hood] = key.split('\u0000') as [string, string];
      const priceable = list.filter(isPriceable);
      return {
        city,
        neighborhood: hood === '' ? null : hood,
        deals: list.length,
        medianPrice: median(priceable.map((d) => d.price_nis as number)),
        medianPpsqm: median(
          priceable.map(
            (d) => d.price_per_sqm_calc ?? (d.price_nis as number) / (d.size_sqm as number),
          ),
        ),
      };
    });
  }

  get cities(): string[] {
    return [...this.byCity.keys()].sort();
  }
}

export interface LoadResult {
  store: DealStore;
  files: string[];
  dropped: number;
}

function parseCsvFile<T>(file: string): T[] {
  const text = readFileSync(file, 'utf8');
  const stripped = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const parsed = Papa.parse<T>(stripped, { header: true, skipEmptyLines: true });
  return parsed.data;
}

/**
 * Load the RAW source files under data/raw/** and run every cleanup/transform
 * in memory (spec: raw data lives on the filesystem; cleaned data exists only
 * inside the process). Sources:
 *   - data/raw/data.gov.il/yeshuvim.csv           (settlement id -> name, name -> code)
 *   - data/raw/nadlan.gov.il/nadlan_*_deals.json  (captures incl. prevDeals)
 *   - data/raw/madlan/madlan_deals_sample.csv     (the challenge sample, messy on purpose)
 */
export function loadStore(dataDir: string): LoadResult {
  const rawDir = path.join(dataDir, 'raw');
  const files: string[] = [];

  // settlements lookup (best-effort — nadlan deals still load without it)
  let idToName = new Map<string, string>();
  let cityToCode = new Map<string, number>();
  let cityEn = new Map<string, string>();
  const yeshuvimFile = path.join(rawDir, 'data.gov.il', 'yeshuvim.csv');
  try {
    const lookups = settlementLookups(parseCsvFile<YeshuvimRow>(yeshuvimFile));
    idToName = lookups.idToName;
    cityToCode = lookups.cityToCode;
    cityEn = lookups.cityEn;
    files.push(yeshuvimFile);
  } catch {
    // missing lookup file — cities stay null for nadlan rows
  }

  const all: Deal[] = [];
  const rawById = new Map<string, unknown>();
  let dropped = 0;

  // nadlan captures
  const nadlanDir = path.join(rawDir, 'nadlan.gov.il');
  let captureFiles: string[] = [];
  try {
    captureFiles = readdirSync(nadlanDir)
      .filter((f) => /^nadlan_.*_deals\.json$/.test(f))
      .sort()
      .map((f) => path.join(nadlanDir, f));
  } catch {
    // no captures yet
  }
  for (const file of captureFiles) {
    try {
      const items =
        (JSON.parse(readFileSync(file, 'utf8')) as { items?: NadlanItem[] }).items ?? [];
      all.push(...nadlanItemsToDeals(items, idToName, rawById));
      files.push(file);
    } catch {
      dropped++;
    }
  }

  // madlan sample
  const madlanFile = path.join(rawDir, 'madlan', 'madlan_deals_sample.csv');
  try {
    all.push(...madlanRowsToDeals(parseCsvFile<MadlanRow>(madlanFile), cityToCode, rawById));
    files.push(madlanFile);
  } catch {
    // sample absent — nadlan data alone still serves
  }

  // validate + dedupe across sources
  const seen = new Set<string>();
  const deals: Deal[] = [];
  for (const candidate of all) {
    const result = DealSchema.safeParse(candidate);
    if (!result.success || !result.data.deal_id || seen.has(result.data.deal_id)) {
      dropped++;
      continue;
    }
    seen.add(result.data.deal_id);
    deals.push(result.data);
  }

  // education institutions (nearest-schools) — join two raw datasets in memory
  let schools: School[] = [];
  try {
    const dg = path.join(rawDir, 'data.gov.il');
    const mosdot = JSON.parse(readFileSync(path.join(dg, 'schools_mosdot.json'), 'utf8'));
    const coords = JSON.parse(readFileSync(path.join(dg, 'schools_coordinates.json'), 'utf8'));
    schools = buildSchools(mosdot, coords);
    files.push(path.join(dg, 'schools_mosdot.json'));
  } catch {
    // schools data absent — nearest-schools endpoints degrade to empty
  }

  // geocoded deal streets ("<city>|<street>" -> lon/lat) for map + schools
  const geocode = new Map<string, { lat: number; lon: number }>();
  try {
    const gc = JSON.parse(
      readFileSync(path.join(rawDir, 'geocode', 'madlan_streets.json'), 'utf8'),
    ) as Record<string, { lat: number; lon: number } | null>;
    for (const [key, ll] of Object.entries(gc)) if (ll) geocode.set(key, ll);
  } catch {
    // no geocode cache — deals simply won't resolve to coordinates
  }

  // Bank-of-Israel policy-rate change-points (refi radar); absent = feature off.
  let boiRates: RatePoint[] = [];
  try {
    boiRates = JSON.parse(readFileSync(path.join(rawDir, 'boi', 'rates.json'), 'utf8'));
    files.push(path.join(rawDir, 'boi', 'rates.json'));
  } catch {
    // no BoI rate data — the refinancing radar reports it as unavailable
  }

  return {
    store: new DealStore(deals, rawById, cityEn, schools, geocode, boiRates),
    files,
    dropped,
  };
}

/** Holds the live store reference; swap() is the single atomic mutation point. */
export class StoreHolder {
  private current: DealStore;
  swappedAt: string;

  constructor(initial: DealStore) {
    this.current = initial;
    this.swappedAt = new Date().toISOString();
  }

  get(): DealStore {
    return this.current;
  }

  swap(next: DealStore): void {
    this.current = next;
    this.swappedAt = new Date().toISOString();
  }
}
