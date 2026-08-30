#!/usr/bin/env -S npx tsx
/*
 * geocode_all.ts
 * ---------------------------------------------------------------------------
 * Geocode EVERY deal's (city, street) — not just the madlan sample — so the
 * nearest-schools lookup and any map view work across the whole store. Deals
 * have a city + street but no coordinates; we geocode each unique street
 * centroid once via OpenStreetMap Nominatim and cache the WGS84 lon/lat.
 *
 * The geocode key is computed EXACTLY as /api/deal/:id/schools resolves it
 * (the raw source row's city|street, falling back to the Deal's), so cached
 * entries always match what the endpoint looks up. Appends to the same cache
 * the madlan geocoder writes.
 *
 * Nominatim policy: <= 1 req/sec, a real User-Agent, cache results. Honoured.
 *
 *   npx tsx packages/server/src/scripts/geocode_all.ts
 * ---------------------------------------------------------------------------
 */

import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.ts';
import { loadStore } from '../engine/store.ts';

const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
const UA = 'deallens/1.0 (real-estate school proximity; contact: dev@deallens.example)';
const DELAY_MS = 1100;
const CACHE = path.join(config.dataDir, 'raw', 'geocode', 'madlan_streets.json');

type LatLon = { lat: number; lon: number };
type Cache = Record<string, LatLon | null>;

function readCache(): Cache {
  try {
    return JSON.parse(fs.readFileSync(CACHE, 'utf8')) as Cache;
  } catch {
    return {};
  }
}

async function geocodeOne(city: string, street: string): Promise<LatLon | null> {
  const url =
    `${NOMINATIM}?format=json&limit=1&countrycodes=il` +
    `&street=${encodeURIComponent(street)}&city=${encodeURIComponent(city)}`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) return null;
  const hits = (await res.json()) as { lat: string; lon: string }[];
  const h = hits[0];
  return h ? { lat: Number(h.lat), lon: Number(h.lon) } : null;
}

const { store } = loadStore(config.dataDir);

// Unique geocode keys across the whole store, keyed exactly like the endpoint.
const keys = new Map<string, { city: string; street: string }>();
for (const d of store.deals) {
  const raw = store.rawById.get(d.deal_id) as { city?: string; street?: string } | undefined;
  const city = (raw?.city ?? d.city ?? '').trim();
  const street = (raw?.street ?? d.street ?? '').trim();
  if (!city || !street) continue;
  const key = `${city}|${street}`;
  if (!keys.has(key)) keys.set(key, { city, street });
}

fs.mkdirSync(path.dirname(CACHE), { recursive: true });
const cache = readCache();
const todo = [...keys].filter(([key]) => !(key in cache));
console.log(`store has ${keys.size} unique streets; ${todo.length} to geocode`);

let done = 0;
let hits = 0;
for (const [key, { city, street }] of todo) {
  try {
    const ll = await geocodeOne(city, street);
    cache[key] = ll;
    if (ll) hits++;
  } catch {
    cache[key] = null;
  }
  done++;
  if (done % 20 === 0 || done === todo.length) {
    fs.writeFileSync(CACHE, JSON.stringify(cache));
    console.log(`  ${done}/${todo.length} (${hits} located)`);
  }
  if (done < todo.length) await new Promise((r) => setTimeout(r, DELAY_MS));
}
fs.writeFileSync(CACHE, JSON.stringify(cache));
const located = Object.values(cache).filter(Boolean).length;
console.log(`done: ${located}/${keys.size} located -> ${CACHE}`);
