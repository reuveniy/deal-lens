import { type OnePager, isPriceable } from '@deallens/shared';
import { median } from './stats.ts';
import type { DealStore } from './store.ts';

/** Precomputable market brief for one city (buyer neighborhood one-pager, #6). */
export function buildOnePager(store: DealStore, city: string): OnePager | null {
  const deals = store.byCity.get(city);
  if (!deals) return null;
  const priceable = deals.filter(isPriceable);

  const roomBuckets = new Map<number, number[]>();
  for (const d of priceable) {
    if (d.rooms === null) continue;
    const list = roomBuckets.get(d.rooms) ?? [];
    list.push(d.price_nis as number);
    roomBuckets.set(d.rooms, list);
  }
  const byRooms = [...roomBuckets.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([rooms, prices]) => ({ rooms, deals: prices.length, medianPrice: median(prices) }));

  const neighborhoods = store.rollups
    .filter((r) => r.city === city && r.neighborhood !== null)
    .sort((a, b) => b.deals - a.deals);

  return {
    city,
    totalDeals: priceable.length,
    medianPrice: median(priceable.map((d) => d.price_nis as number)),
    medianPpsqm: median(
      priceable.map(
        (d) => d.price_per_sqm_calc ?? (d.price_nis as number) / (d.size_sqm as number),
      ),
    ),
    byRooms,
    neighborhoods,
  };
}
