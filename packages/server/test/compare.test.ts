import type { Deal } from '@deallens/shared';
import { describe, expect, test } from 'vitest';
import { computeComparison, computeReality } from '../src/engine/buyer.ts';
import { median } from '../src/engine/stats.ts';
import { DealStore } from '../src/engine/store.ts';

function deal(over: Partial<Deal>): Deal {
  return {
    deal_id: Math.random().toString(36).slice(2),
    city: 'חולון',
    settlement_code: null,
    neighborhood: null,
    street: null,
    property_type: 'דירה',
    rooms: 4,
    size_sqm: 90,
    floor: null,
    total_floors: null,
    year_built: null,
    condition: null,
    has_elevator: null,
    has_parking: null,
    has_balcony: null,
    has_safe_room: null,
    deal_date: '2026-01-01',
    price_nis: 2_000_000,
    price_per_sqm: null,
    source: 'רשות המסים',
    price_per_sqm_calc: null,
    ...over,
  };
}

describe('computeComparison', () => {
  test('reports per-area medians and enoughData flags', () => {
    const store = new DealStore([
      ...Array.from({ length: 6 }, () =>
        deal({ city: 'חולון', price_nis: 2_000_000, size_sqm: 100 }),
      ),
      ...Array.from({ length: 3 }, () =>
        deal({ city: 'אורנית', price_nis: 3_000_000, size_sqm: 120 }),
      ),
    ]);
    const { a, b } = computeComparison(store, { cityA: 'חולון', cityB: 'אורנית' });
    expect(a.deals).toBe(6);
    expect(a.enoughData).toBe(true);
    expect(a.medianPrice).toBe(2_000_000);
    expect(b.deals).toBe(3);
    expect(b.enoughData).toBe(false);
  });
});

describe('computeReality', () => {
  test('only counts deals at or under budget and buckets by rooms', () => {
    const store = new DealStore([
      deal({ price_nis: 1_500_000, rooms: 3, size_sqm: 70 }),
      deal({ price_nis: 1_800_000, rooms: 3, size_sqm: 75 }),
      deal({ price_nis: 2_500_000, rooms: 4, size_sqm: 100 }), // over budget
    ]);
    const r = computeReality(store, { budget: 2_000_000, city: 'חולון' });
    expect(r.affordable).toBe(2);
    expect(r.byRooms).toEqual([{ rooms: 3, deals: 2, medianSize: median([70, 75]) }]);
  });
});
