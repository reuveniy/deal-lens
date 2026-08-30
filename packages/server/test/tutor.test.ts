import type { Deal } from '@deallens/shared';
import { describe, expect, test } from 'vitest';
import { buildTutorQuestion } from '../src/engine/buyer.ts';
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
    price_nis: 1_800_000,
    price_per_sqm: null,
    source: 'רשות המסים',
    price_per_sqm_calc: null,
    ...over,
  };
}

describe('buildTutorQuestion', () => {
  test('returns null when no cohort is well sampled', () => {
    const store = new DealStore(Array.from({ length: 5 }, () => deal({})));
    expect(buildTutorQuestion(store, 0)).toBeNull();
  });

  test('picks a well-sampled cohort with its true median ₪/sqm', () => {
    const store = new DealStore(
      Array.from({ length: 20 }, () =>
        deal({ city: 'חולון', rooms: 3, price_nis: 1_800_000, size_sqm: 60 }),
      ),
    );
    const q = buildTutorQuestion(store, 0);
    expect(q).not.toBeNull();
    expect(q?.city).toBe('חולון');
    expect(q?.rooms).toBe(3);
    expect(q?.deals).toBe(20);
    expect(q?.actualMedianPpsqm).toBe(30_000); // 1.8M / 60
  });
});
