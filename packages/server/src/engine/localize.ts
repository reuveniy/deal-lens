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
  if (locale === 'he') return deal;
  return {
    ...deal,
    city: latinCity(deal.city, store.cityEn),
    neighborhood: transliterate(deal.neighborhood),
    street: transliterate(deal.street),
    property_type: translateEnum(deal.property_type, 'property_type'),
    condition: translateEnum(deal.condition, 'condition'),
    source: translateEnum(deal.source, 'source'),
  };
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
