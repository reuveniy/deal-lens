import type { Deal } from '@deallens/shared';
import { fc, test } from '@fast-check/vitest';
import { describe, expect } from 'vitest';
import { computeRenovation } from '../src/engine/renovation.ts';
import { DealStore } from '../src/engine/store.ts';

function deal(over: Partial<Deal> & { deal_id: string }): Deal {
  return {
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
    deal_date: '2024-01-01',
    price_nis: 2_700_000,
    price_per_sqm: null,
    source: 'רשות המסים',
    price_per_sqm_calc: 30_000,
    ...over,
  };
}

/** `n` priceable deals with a fixed condition and ₪/sqm. */
function cohort(prefix: string, n: number, condition: string, ppsqm: number): Deal[] {
  return Array.from({ length: n }, (_, i) =>
    deal({
      deal_id: `${prefix}-${i}`,
      condition,
      size_sqm: 90,
      price_nis: ppsqm * 90,
      price_per_sqm_calc: ppsqm,
    }),
  );
}

describe('computeRenovation — cohort medians & uplift', () => {
  test('renovated vs unrenovated gap is computed correctly', () => {
    const store = new DealStore([
      ...cohort('R', 6, 'משופץ', 40_000),
      ...cohort('N', 6, 'חדש מקבלן', 44_000),
      ...cohort('U', 6, 'דורש שיפוץ', 30_000),
      ...cohort('K', 6, 'שמור', 34_000),
    ]);
    const r = computeRenovation(store, { city: 'חולון' });
    expect(r.enoughData).toBe(true);
    expect(r.mode).toBe('ok');
    expect(r.renovatedCount).toBe(12);
    expect(r.unrenovatedCount).toBe(12);
    // renovated median of {40k×6, 44k×6} = 42k ; unrenovated {30k×6, 34k×6} = 32k
    expect(r.renovatedMedianPpsqm).toBe(42_000);
    expect(r.unrenovatedMedianPpsqm).toBe(32_000);
    expect(r.upliftPpsqm).toBe(10_000);
    expect(r.upliftPct).toBe(31.3); // round(10000/32000*1000)/10
    expect(r.medianSize).toBe(90);
    expect(r.exampleUplift).toBe(900_000); // 10000 × 90
  });

  test('rooms filter narrows both cohorts', () => {
    const store = new DealStore([
      ...cohort('R3', 6, 'משופץ', 42_000).map((d) => ({ ...d, rooms: 3 })),
      ...cohort('U3', 6, 'שמור', 32_000).map((d) => ({ ...d, rooms: 3 })),
      ...cohort('R5', 6, 'משופץ', 60_000).map((d) => ({ ...d, rooms: 5 })),
    ]);
    const r = computeRenovation(store, { city: 'חולון', rooms: 3 });
    expect(r.rooms).toBe(3);
    expect(r.renovatedCount).toBe(6);
    expect(r.unrenovatedCount).toBe(6);
    expect(r.renovatedMedianPpsqm).toBe(42_000);
  });
});

describe('computeRenovation — thin data refusal', () => {
  test('a thin renovated cohort refuses', () => {
    const store = new DealStore([
      ...cohort('R', 2, 'משופץ', 42_000),
      ...cohort('U', 20, 'דורש שיפוץ', 30_000),
    ]);
    const r = computeRenovation(store, { city: 'חולון' });
    expect(r.enoughData).toBe(false);
    expect(r.mode).toBe('insufficient');
    expect(r.upliftPpsqm).toBeNull();
    expect(r.upliftPct).toBeNull();
    expect(r.exampleUplift).toBeNull();
  });

  test('rows without a condition are ignored (nadlan rows lack condition)', () => {
    const store = new DealStore([
      ...cohort('U', 20, 'דורש שיפוץ', 30_000),
      ...Array.from({ length: 20 }, (_, i) => deal({ deal_id: `X-${i}`, condition: null })),
    ]);
    const r = computeRenovation(store, { city: 'חולון' });
    // no renovated cohort at all
    expect(r.renovatedCount).toBe(0);
    expect(r.enoughData).toBe(false);
  });
});

describe('computeRenovation — invariants', () => {
  const CONDITIONS = ['דורש שיפוץ', 'שמור', 'במצב טוב', 'משופץ', 'חדש מקבלן', ''] as const;
  const dealArb = fc.record({
    condition: fc.constantFrom(...CONDITIONS),
    ppsqm: fc.integer({ min: 8_000, max: 90_000 }),
  });

  test.prop([fc.array(dealArb, { maxLength: 60 })])(
    'enoughData implies both cohorts cleared the floor, and uplift is consistent',
    (specs) => {
      const deals = specs.map((s, i) =>
        deal({
          deal_id: `G-${i}`,
          condition: s.condition === '' ? null : s.condition,
          size_sqm: 90,
          price_nis: s.ppsqm * 90,
          price_per_sqm_calc: s.ppsqm,
        }),
      );
      const store = new DealStore(deals);
      const r = computeRenovation(store, { city: 'חולון' });
      if (r.enoughData) {
        expect(r.renovatedCount).toBeGreaterThanOrEqual(5);
        expect(r.unrenovatedCount).toBeGreaterThanOrEqual(5);
        expect(r.upliftPpsqm).toBe(
          (r.renovatedMedianPpsqm as number) - (r.unrenovatedMedianPpsqm as number),
        );
      } else {
        expect(r.upliftPpsqm).toBeNull();
      }
      // counts never exceed the classifiable pool
      expect(r.renovatedCount + r.unrenovatedCount).toBeLessThanOrEqual(deals.length);
    },
  );
});
