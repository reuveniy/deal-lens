import { type Deal, madlanRowsToDeals, nadlanItemsToDeals, parseFloor } from '@deallens/shared';
import { fc, test } from '@fast-check/vitest';
import { describe, expect } from 'vitest';
import { median } from '../src/engine/stats.ts';
import { DealStore } from '../src/engine/store.ts';

// ---- arbitraries --------------------------------------------------------------

const cityArb = fc.constantFrom('תל אביב-יפו', 'חולון', 'פתח תקווה', 'אורנית', 'באר שבע');
const hoodArb = fc.option(fc.constantFrom('המשתלה', 'נאות רחל', 'מרכז', 'הצפון הישן'), {
  nil: null,
});

const dealArb: fc.Arbitrary<Deal> = fc.record({
  deal_id: fc.uuid(),
  city: fc.option(cityArb, { nil: null }),
  settlement_code: fc.option(fc.integer({ min: 1, max: 9999 }), { nil: null }),
  neighborhood: hoodArb,
  street: fc.option(fc.constantFrom('הרצל', 'ביאליק', 'סוקולוב'), { nil: null }),
  property_type: fc.option(fc.constantFrom('דירה', 'בית פרטי', 'דירת גן'), { nil: null }),
  rooms: fc.option(fc.double({ min: 1, max: 8, noNaN: true }), { nil: null }),
  size_sqm: fc.option(fc.integer({ min: 20, max: 400 }), { nil: null }),
  floor: fc.option(fc.integer({ min: -1, max: 40 }), { nil: null }),
  total_floors: fc.option(fc.integer({ min: 1, max: 45 }), { nil: null }),
  year_built: fc.option(fc.integer({ min: 1930, max: 2026 }), { nil: null }),
  condition: fc.option(fc.constantFrom('משופץ', 'שמור', 'דורש שיפוץ'), { nil: null }),
  has_elevator: fc.option(fc.boolean(), { nil: null }),
  has_parking: fc.option(fc.boolean(), { nil: null }),
  has_balcony: fc.option(fc.boolean(), { nil: null }),
  has_safe_room: fc.option(fc.boolean(), { nil: null }),
  deal_date: fc.option(
    fc
      .date({ min: new Date('1998-01-01'), max: new Date('2026-08-29') })
      .map((d) => d.toISOString().slice(0, 10)),
    { nil: null },
  ),
  price_nis: fc.option(fc.integer({ min: 100_000, max: 20_000_000 }), { nil: null }),
  price_per_sqm: fc.option(fc.integer({ min: 1000, max: 120_000 }), { nil: null }),
  source: fc.option(fc.constantFrom('רשות המסים', 'מתווך', 'בעל נכס'), { nil: null }),
  price_per_sqm_calc: fc.option(fc.integer({ min: 1000, max: 120_000 }), { nil: null }),
});

const dealsArb = fc.array(dealArb, { maxLength: 120 });

// ---- properties ---------------------------------------------------------------

describe('DealStore', () => {
  test.prop([dealsArb])('city index partitions exactly the deals that have a city', (deals) => {
    const store = new DealStore(deals);
    const indexed = [...store.byCity.values()].reduce((a, list) => a + list.length, 0);
    const withCity = deals.filter((d) => d.city !== null).length;
    expect(indexed).toBe(withCity);
    for (const [city, list] of store.byCity) {
      for (const d of list) expect(d.city).toBe(city);
    }
  });

  test.prop([dealsArb])('rollup deal counts equal a naive recompute', (deals) => {
    const store = new DealStore(deals);
    for (const rollup of store.rollups) {
      const naive = deals.filter(
        (d) => d.city === rollup.city && (d.neighborhood ?? null) === rollup.neighborhood,
      );
      expect(rollup.deals).toBe(naive.length);
    }
    // every deal with a city appears in exactly one rollup
    const total = store.rollups.reduce((a, r) => a + r.deals, 0);
    expect(total).toBe(deals.filter((d) => d.city !== null).length);
  });

  test.prop([dealsArb])('rollup medians match a naive recompute', (deals) => {
    const store = new DealStore(deals);
    for (const rollup of store.rollups) {
      const prices = deals
        .filter(
          (d) =>
            d.city === rollup.city &&
            (d.neighborhood ?? null) === rollup.neighborhood &&
            d.price_nis !== null &&
            d.price_nis > 0 &&
            d.size_sqm !== null &&
            d.size_sqm > 0 &&
            d.deal_date !== null,
        )
        .map((d) => d.price_nis as number);
      expect(rollup.medianPrice).toBe(median(prices));
    }
  });
});

describe('median', () => {
  test.prop([fc.array(fc.double({ noNaN: true, noDefaultInfinity: true }))])(
    'is bounded by min and max and permutation-invariant',
    (xs) => {
      const m = median(xs);
      if (xs.length === 0) {
        expect(m).toBeNull();
        return;
      }
      expect(m).not.toBeNull();
      expect(m as number).toBeGreaterThanOrEqual(Math.min(...xs));
      expect(m as number).toBeLessThanOrEqual(Math.max(...xs));
      expect(median([...xs].reverse())).toBe(m);
    },
  );
});

describe('in-memory transforms', () => {
  test('parseFloor never throws on arbitrary input and maps known Hebrew labels', () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        parseFloor(s); // total function
      }),
    );
    expect(parseFloor('קרקע')).toBe(0);
    expect(parseFloor('מרתף')).toBe(-1);
    expect(parseFloor('שניה')).toBe(2);
    expect(parseFloor('ארבעים וארבע')).toBe(44);
    expect(parseFloor('חמישית, שישית')).toBe(5);
    expect(parseFloor('קומה 3')).toBe(3);
  });

  const prevDealArb = fc.record({
    dealDate: fc
      .date({ min: new Date('1998-01-01'), max: new Date('2026-08-29'), noInvalidDate: true })
      .map((d) => d.toISOString().slice(0, 10)),
    dealAmount: fc.integer({ min: 100_000, max: 20_000_000 }),
  });
  const nadlanItemArb = fc.record({
    row_id: fc.integer({ min: 1, max: 9999 }),
    settlmentID: fc.constantFrom(5000, 3760, 6100),
    address: fc.constantFrom('הנורית 8', 'סוקולוב 61', '0'),
    dealDate: fc.constantFrom('2026-07-06', '2024-01-15'),
    dealAmount: fc.integer({ min: 0, max: 20_000_000 }),
    assetArea: fc.integer({ min: 0, max: 400 }),
    roomNum: fc.constantFrom(0, 3, 4.5),
    floor: fc.constantFrom('שניה', 'קרקע', '', 'עשרים ואחת'),
    yearBuilt: fc.integer({ min: 0, max: 2026 }),
    prevDeals: fc.array(prevDealArb, { maxLength: 3 }),
  });
  const settlements = new Map([
    ['5000', 'תל אביב - יפו'],
    ['3760', 'אורנית'],
  ]);

  test.prop([fc.array(nadlanItemArb, { maxLength: 40 })])(
    'nadlan conversion emits one row per deal incl. prevDeals, with unique ids',
    (items) => {
      // unique row_ids per settlement for a fair id-uniqueness check
      const unique = items.filter(
        (it, i) =>
          items.findIndex((x) => x.row_id === it.row_id && x.settlmentID === it.settlmentID) === i,
      );
      const deals = nadlanItemsToDeals(unique, settlements);
      const expected = unique.reduce((a, it) => a + 1 + it.prevDeals.length, 0);
      expect(deals).toHaveLength(expected);
      expect(new Set(deals.map((d) => d.deal_id)).size).toBe(deals.length);
      // zero sentinels never survive as zeros
      for (const d of deals) {
        expect(d.price_nis).not.toBe(0);
        expect(d.size_sqm).not.toBe(0);
        expect(d.year_built).not.toBe(0);
        expect(d.source).toBe('רשות המסים');
      }
      // city normalization applied
      for (const d of deals) {
        if (d.settlement_code === 5000) expect(d.city).toBe('תל אביב-יפו');
      }
    },
  );

  test('madlan cleaning handles the messy vocabulary and dedupes by deal_id', () => {
    const rows = [
      {
        deal_id: 'D1',
        city: 'ת"א',
        rooms: '3 חדרים',
        size_sqm: '80',
        price_nis: '₪2,500,000',
        has_elevator: 'כן',
        has_parking: 'no',
        deal_date: '15/03/2024',
        source: 'מתווך',
      },
      { deal_id: 'D1', city: 'תל אביב', rooms: '4', size_sqm: '90', price_nis: '3000000' },
      { deal_id: 'D2', city: 'באר-שבע', deal_date: 'Mar 2024', has_safe_room: '1' },
    ];
    const deals = madlanRowsToDeals(rows);
    expect(deals).toHaveLength(2);
    const d1 = deals[0] as Deal;
    expect(d1.city).toBe('תל אביב-יפו');
    expect(d1.rooms).toBe(3);
    expect(d1.price_nis).toBe(2_500_000);
    expect(d1.has_elevator).toBe(true);
    expect(d1.has_parking).toBe(false);
    expect(d1.deal_date).toBe('2024-03-15');
    expect(d1.price_per_sqm_calc).toBe(31_250);
    const d2 = deals[1] as Deal;
    expect(d2.city).toBe('באר שבע');
    expect(d2.deal_date).toBe('2024-03-01');
    expect(d2.has_safe_room).toBe(true);
  });
});
