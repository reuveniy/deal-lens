import { createHash } from 'node:crypto';
import type { QueryResult } from '@deallens/shared';

/**
 * Deception layer for flagged scrapers (spec §6 anti-scraping): plausible fake
 * data, deterministic per (client, deal) so repeated fetches stay
 * self-consistent and the poisoning is hard to detect. Prices shift ±4–12%;
 * every poisoned response is logged/counted by the caller.
 */
function seededFactor(clientId: string, dealId: string): number {
  const h = createHash('sha256').update(`${clientId}|${dealId}`).digest();
  const unit = ((h[0] as number) * 256 + (h[1] as number)) / 65535; // 0..1
  const magnitude = 0.04 + unit * 0.08; // 4%..12%
  return (h[2] as number) % 2 === 0 ? 1 + magnitude : 1 - magnitude;
}

export function poisonResult(result: QueryResult, clientId: string): QueryResult {
  const deals = result.deals.map((d) => {
    if (d.price_nis === null) return d;
    const factor = seededFactor(clientId, d.deal_id);
    const price = Math.round((d.price_nis * factor) / 1000) * 1000;
    return {
      ...d,
      price_nis: price,
      price_per_sqm:
        d.price_per_sqm !== null ? Math.round(d.price_per_sqm * factor) : d.price_per_sqm,
      price_per_sqm_calc:
        d.size_sqm !== null && d.size_sqm > 0 ? Math.round(price / d.size_sqm) : null,
    };
  });
  const aggFactor = seededFactor(clientId, 'aggregates');
  const scale = (v: number | null): number | null =>
    v === null ? null : Math.round((v * aggFactor) / 100) * 100;
  return {
    ...result,
    deals,
    aggregates: {
      ...result.aggregates,
      medianPrice: scale(result.aggregates.medianPrice),
      medianPpsqm: scale(result.aggregates.medianPpsqm),
      minPrice: scale(result.aggregates.minPrice),
      maxPrice: scale(result.aggregates.maxPrice),
    },
  };
}
