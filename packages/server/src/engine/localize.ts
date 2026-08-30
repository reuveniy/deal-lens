import {
  type Deal,
  type QueryResult,
  latinCity,
  translateEnum,
  transliterate,
} from '@deallens/shared';
import type { DealStore } from './store.ts';

export type Locale = 'he' | 'en';

export function localeOf(value: unknown): Locale {
  return value === 'en' ? 'en' : 'he';
}

/**
 * Translate a deal's textual data to Latin script for the English UI: city via
 * the official Latin settlement name, street/neighborhood/property_type via
 * best-effort transliteration. Hebrew is returned unchanged for `he`.
 */
export function localizeDeal(deal: Deal, locale: Locale, store: DealStore): Deal {
  // Whether a nearest-schools lookup will actually resolve for this deal — the
  // SAME (city, street) geocode key /api/deal/:id/schools uses. The UI gates the
  // "מוסדות חינוך" affordance on this so we never offer it for a deal we can't
  // place (no street, or a street OSM couldn't geocode). Only ever set to true —
  // absent means "no records", which is exactly what the UI hides.
  const hasSchools = dealHasSchools(deal, store) || undefined;
  if (locale === 'he') return hasSchools ? { ...deal, hasSchools } : deal;
  return {
    ...deal,
    city: latinCity(deal.city, store.cityEn),
    neighborhood: transliterate(deal.neighborhood),
    street: transliterate(deal.street),
    property_type: translateEnum(deal.property_type, 'property_type'),
    condition: translateEnum(deal.condition, 'condition'),
    source: translateEnum(deal.source, 'source'),
    ...(hasSchools ? { hasSchools } : {}),
  };
}

/**
 * True when this deal's (city, street) is present in the geocode cache, so the
 * nearest-schools endpoint will return records. Keyed exactly as that endpoint
 * resolves it (raw source row's city|street, falling back to the Deal's), and
 * false when no school dataset loaded at all.
 */
function dealHasSchools(deal: Deal, store: DealStore): boolean {
  if (store.schools.length === 0) return false;
  const raw = store.rawById.get(deal.deal_id) as { city?: string; street?: string } | undefined;
  const city = (raw?.city ?? deal.city ?? '').trim();
  const street = (raw?.street ?? deal.street ?? '').trim();
  if (!city || !street) return false;
  return store.geocode.has(`${city}|${street}`);
}

export function localizeResult(result: QueryResult, locale: Locale, store: DealStore): QueryResult {
  if (locale === 'he') return result;
  return {
    ...result,
    spec: {
      ...result.spec,
      city: result.spec.city ? (latinCity(result.spec.city, store.cityEn) ?? undefined) : undefined,
    },
    deals: result.deals.map((d) => localizeDeal(d, locale, store)),
  };
}
