import type { Deal } from '@deallens/shared';
import { fc, test } from '@fast-check/vitest';
import { describe, expect } from 'vitest';
import { computeRetrospective } from '../src/engine/retrospective.ts';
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

/** `n` priceable deals in a given year at a fixed ₪/sqm. */
function yearPool(year: number, n: number, ppsqm: number): Deal[] {
  return Array.from({ length: n }, (_, i) =>
    deal({
      deal_id: `${year}-${i}`,
      deal_date: `${year}-06-15`,
      size_sqm: 90,
      price_nis: ppsqm * 90,
      price_per_sqm_calc: ppsqm,
    }),
  );
}

describe('computeRetrospective — thin data refusal', () => {
  test('fewer than two well-sampled years -> insufficient, no trend', () => {
    // one counted year (5 deals) + one thin year (3 deals)
    const store = new DealStore([...yearPool(2024, 5, 30_000), ...yearPool(2022, 3, 28_000)]);
    const r = computeRetrospective(store, { city: 'חולון' });
    expect(r.enoughData).toBe(false);
    expect(r.mode).toBe('insufficient');
    expect(r.countedYears).toBe(1);
    expect(r.changePct).toBeNull();
    expect(r.direction).toBeNull();
    expect(r.firstYear).toBeNull();
    expect(r.lastYear).toBeNull();
    // the per-year rows are still returned so the UI can show the thin note
    expect(r.years.length).toBe(2);
    expect(r.totalDeals).toBe(8);
  });

  test('unknown city -> insufficient with no years', () => {
    const store = new DealStore(yearPool(2024, 20, 30_000));
    const r = computeRetrospective(store, { city: 'עיר לא קיימת' });
    expect(r.enoughData).toBe(false);
    expect(r.years.length).toBe(0);
  });
});

describe('computeRetrospective — trend math', () => {
  test('a rising city reports the right change, direction and endpoints', () => {
    const store = new DealStore([...yearPool(2022, 6, 30_000), ...yearPool(2024, 6, 36_000)]);
    const r = computeRetrospective(store, { city: 'חולון' });
    expect(r.enoughData).toBe(true);
    expect(r.mode).toBe('ok');
    expect(r.countedYears).toBe(2);
    expect(r.firstYear).toBe(2022);
    expect(r.lastYear).toBe(2024);
    expect(r.firstPpsqm).toBe(30_000);
    expect(r.lastPpsqm).toBe(36_000);
    expect(r.changePct).toBe(20); // (36000-30000)/30000
    expect(r.direction).toBe('rising');
    expect(r.peakYear).toBe(2024);
  });

  test('a falling city is flagged falling', () => {
    const store = new DealStore([...yearPool(2021, 8, 50_000), ...yearPool(2023, 8, 40_000)]);
    const r = computeRetrospective(store, { city: 'חולון' });
    expect(r.direction).toBe('falling');
    expect(r.changePct).toBe(-20);
    expect(r.peakYear).toBe(2021);
  });

  test('a stable city (within the flat band) is flagged flat', () => {
    const store = new DealStore([...yearPool(2021, 8, 40_000), ...yearPool(2023, 8, 40_400)]);
    const r = computeRetrospective(store, { city: 'חולון' });
    expect(r.direction).toBe('flat');
    expect(r.changePct).toBe(1);
  });
});

describe('computeRetrospective — invariants', () => {
  const yearArb = fc.record({
    year: fc.integer({ min: 2015, max: 2026 }),
    n: fc.integer({ min: 0, max: 12 }),
    ppsqm: fc.integer({ min: 8_000, max: 80_000 }),
  });

  test.prop([fc.array(yearArb, { maxLength: 8 })])(
    'years are ascending, sum to totalDeals, and endpoints match the counted span',
    (specs) => {
      // merge duplicate years so each year appears once with combined count
      const merged = new Map<number, { n: number; ppsqm: number }>();
      for (const s of specs) {
        const cur = merged.get(s.year);
        if (cur) cur.n += s.n;
        else merged.set(s.year, { n: s.n, ppsqm: s.ppsqm });
      }
      const deals: Deal[] = [];
      for (const [year, { n, ppsqm }] of merged) deals.push(...yearPool(year, n, ppsqm));
      const store = new DealStore(deals);
      const r = computeRetrospective(store, { city: 'חולון' });

      // ascending, no duplicate years
      for (let i = 1; i < r.years.length; i++) {
        expect((r.years[i]?.year as number) > (r.years[i - 1]?.year as number)).toBe(true);
      }
      // per-year deals sum to totalDeals
      expect(r.years.reduce((a, y) => a + y.deals, 0)).toBe(r.totalDeals);
      // counted years all clear the floor
      const counted = r.years.filter((y) => y.enoughData);
      expect(counted.length).toBe(r.countedYears);
      for (const y of counted) expect(y.deals).toBeGreaterThanOrEqual(5);

      if (r.enoughData) {
        expect(r.firstYear).toBe(counted[0]?.year);
        expect(r.lastYear).toBe(counted[counted.length - 1]?.year);
        expect(r.firstPpsqm).toBe(counted[0]?.medianPpsqm);
        expect(r.lastPpsqm).toBe(counted[counted.length - 1]?.medianPpsqm);
      } else {
        expect(r.direction).toBeNull();
        expect(r.changePct).toBeNull();
      }
    },
  );
});
