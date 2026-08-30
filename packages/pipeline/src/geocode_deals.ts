#!/usr/bin/env -S npx tsx
/*
 * geocode_deals.ts
 * ---------------------------------------------------------------------------
 * Deal records carry a city + street but no coordinates. To place them on the
 * map / find the nearest schools, we geocode each unique (city, street) once
 * via OpenStreetMap Nominatim (street-centroid; deals have no house number) and
 * cache the WGS84 lon/lat. The cache is the persisted artifact — geocoding is
 * an external, rate-limited call we never want to repeat at boot.
 *
 * Nominatim usage policy: <= 1 request/second, a real User-Agent, cache results.
 * We honour all three. Misses are cached as null so they aren't retried forever.
 *
 *   npx tsx geocode_deals.ts              # geocode madlan streets not yet cached
 *   npx tsx geocode_deals.ts --refresh    # re-geocode everything
 * ---------------------------------------------------------------------------
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { raw } from './paths.ts';

const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
const UA = 'deallens/1.0 (real-estate school proximity; contact: dev@deallens.example)';
const DELAY_MS = 1100;

export const GEOCODE_CACHE = raw('geocode', 'madlan_streets.json');
const MADLAN_CSV = raw('madlan', 'madlan_deals_sample.csv');

export interface LatLon {
  lat: number;
  lon: number;
}
export type GeocodeCache = Record<string, LatLon | null>;

export const geoKey = (city: string, street: string): string => `${city.trim()}|${street.trim()}`;

function readCache(): GeocodeCache {
  try {
    return JSON.parse(fs.readFileSync(GEOCODE_CACHE, 'utf8')) as GeocodeCache;
  } catch {
    return {};
  }
}

function uniqueStreets(): { city: string; street: string }[] {
  const csv = fs.readFileSync(MADLAN_CSV, 'utf8').replace(/^﻿/, '');
  const [header, ...lines] = csv.split(/\r?\n/).filter((l) => l.trim());
  const cols = (header ?? '').split(',');
  const ci = cols.indexOf('city');
  const si = cols.indexOf('street');
  const seen = new Set<string>();
  const out: { city: string; street: string }[] = [];
  for (const line of lines) {
    const f = line.split(',');
    const city = (f[ci] ?? '').trim();
    const street = (f[si] ?? '').trim();
    if (!city || !street) continue;
    const key = geoKey(city, street);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ city, street });
  }
  return out;
}

async function geocodeOne(city: string, street: string): Promise<LatLon | null> {
  const url =
    `${NOMINATIM}?format=json&limit=1&countrycodes=il` +
    `&street=${encodeURIComponent(street)}&city=${encodeURIComponent(city)}`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) return null;
  const hits = (await res.json()) as { lat: string; lon: string }[];
  const h = hits[0];
  if (!h) return null;
  return { lat: Number(h.lat), lon: Number(h.lon) };
}

export async function geocodeDeals(refresh = false): Promise<void> {
  fs.mkdirSync(path.dirname(GEOCODE_CACHE), { recursive: true });
  const cache = refresh ? {} : readCache();
  const streets = uniqueStreets();
  const todo = streets.filter(({ city, street }) => !(geoKey(city, street) in cache));
  console.log(`${streets.length} unique streets, ${todo.length} to geocode`);

  let hits = 0;
  for (let i = 0; i < todo.length; i++) {
    const { city, street } = todo[i] as { city: string; street: string };
    try {
      const ll = await geocodeOne(city, street);
      cache[geoKey(city, street)] = ll;
      if (ll) hits++;
    } catch {
      cache[geoKey(city, street)] = null;
    }
    // Persist incrementally so a crash never loses progress.
    if (i % 10 === 0 || i === todo.length - 1) {
      fs.writeFileSync(GEOCODE_CACHE, JSON.stringify(cache, null, 0));
    }
    if (i < todo.length - 1) await new Promise((r) => setTimeout(r, DELAY_MS));
  }
  fs.writeFileSync(GEOCODE_CACHE, JSON.stringify(cache, null, 0));
  const total = Object.values(cache).filter(Boolean).length;
  console.log(`geocoded ${hits} new; ${total}/${streets.length} located -> ${GEOCODE_CACHE}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await geocodeDeals(process.argv.includes('--refresh'));
}
