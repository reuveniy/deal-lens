import type { Deal } from '@deallens/shared';
import { monthlyPayment, rateAt } from '@deallens/shared';
import { test as fcTest } from '@fast-check/vitest';
import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { refinanceRadar } from '../src/engine/refinance.ts';
import { DealStore } from '../src/engine/store.ts';

const POINTS = [
  { date: '2008-01-01', rate: 4.0 },
  { date: '2020-04-06', rate: 0.1 },
  { date: '2022-04-11', rate: 0.35 },
  { date: '2023-05-25', rate: 4.75 },
  { date: '2026-07-09', rate: 3.5 },
];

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
    deal_date: '2010-01-01',
    price_nis: 2_000_000,
    price_per_sqm: null,
    source: 'רשות המסים',
    price_per_sqm_calc: null,
    ...over,
  };
}

describe('rateAt', () => {
  test('returns the last change-point on or before a date, null before the first', () => {
    expect(rateAt(POINTS, '2007-01-01')).toBeNull();
    expect(rateAt(POINTS, '2008-06-01')).toBe(4.0);
    expect(rateAt(POINTS, '2021-01-01')).toBe(0.1);
    expect(rateAt(POINTS, '2026-08-30')).toBe(3.5);
  });

  fcTest.prop([fc.integer({ min: 2008, max: 2030 }), fc.integer({ min: 1, max: 12 })])(
    'is always one of the known rates (or null) and never invented',
    (y, mo) => {
      const date = `${y}-${String(mo).padStart(2, '0')}-15`;
      const r = rateAt(POINTS, date);
      expect(r === null || POINTS.some((p) => p.rate === r)).toBe(true);
    },
  );
});

describe('monthlyPayment', () => {
  test('a higher rate costs more; zero rate is straight amortization', () => {
    expect(monthlyPayment(1_000_000, 0, 100)).toBeCloseTo(10_000, 5);
    expect(monthlyPayment(1_000_000, 5, 300)).toBeGreaterThan(monthlyPayment(1_000_000, 3, 300));
  });
});

describe('refinanceRadar', () => {
  test('flags only deals whose rate dropped past the threshold, with positive savings', () => {
    const store = new DealStore(
      [
        deal({ deal_date: '2008-06-01', price_nis: 2_000_000 }), // 4.0 -> 3.5, drop 0.5 (no)
        deal({ deal_date: '2010-01-01', price_nis: 2_000_000 }), // 4.0 -> 3.5, drop 0.5 (no)
      ],
      new Map(),
      new Map(),
      [],
      new Map(),
      POINTS,
    );
    const r = refinanceRadar(store, {});
    expect(r.ratesAvailable).toBe(true);
    expect(r.currentRate).toBe(3.5);
    // 4.0 -> 3.5 is only 0.5pp, below the 2pp threshold → no opportunities.
    expect(r.opportunities).toHaveLength(0);
  });

  test('reports unavailable when no rate data is loaded', () => {
    const store = new DealStore([deal({})]);
    const r = refinanceRadar(store, {});
    expect(r.ratesAvailable).toBe(false);
    expect(r.currentRate).toBeNull();
    expect(r.opportunities).toHaveLength(0);
  });

  test('a big historical drop produces a ranked, positive-saving opportunity', () => {
    const store = new DealStore(
      [deal({ deal_date: '2008-06-01', price_nis: 2_000_000 })],
      new Map(),
      new Map(),
      [],
      new Map(),
      // rate was 8 in 2008, 3.5 now → 4.5pp drop
      [
        { date: '2008-01-01', rate: 8 },
        { date: '2026-07-09', rate: 3.5 },
      ],
    );
    const r = refinanceRadar(store, {});
    expect(r.opportunities).toHaveLength(1);
    expect(r.opportunities[0]?.rateDropPct).toBeCloseTo(4.5, 5);
    expect(r.opportunities[0]?.monthlySaving).toBeGreaterThan(0);
  });
});
