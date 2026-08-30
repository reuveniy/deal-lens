import { type CompsAttributes, type Deal, MIN_SAMPLE } from '@deallens/shared';
import { fc, test } from '@fast-check/vitest';
import { describe, expect } from 'vitest';
import {
  BROKER_COMPS_K,
  type CompFeatures,
  compDistance,
  computeComps,
  featuresOfDeal,
} from '../src/engine/broker.ts';
import { DealStore } from '../src/engine/store.ts';

function deal(over: Partial<Deal>): Deal {
  return {
    deal_id: Math.random().toString(36).slice(2),
    city: 'חולון',
    settlement_code: null,
    neighborhood: 'ק. שרת',
    street: null,
    property_type: 'דירה',
    rooms: 4,
    size_sqm: 90,
    floor: null,
    total_floors: null,
    year_built: 2000,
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

// Arbitrary comparability features (numeric fields may be null — data degrades
// per-column, and the distance must stay total and symmetric regardless).
const featuresArb: fc.Arbitrary<CompFeatures> = fc.record({
  rooms: fc.option(fc.integer({ min: 1, max: 8 }), { nil: null }),
  size_sqm: fc.option(fc.integer({ min: 20, max: 300 }), { nil: null }),
  year_built: fc.option(fc.integer({ min: 1950, max: 2026 }), { nil: null }),
  neighborhood: fc.option(fc.constantFrom('א', 'ב', 'ג'), { nil: null }),
  property_type: fc.option(fc.constantFrom('דירה', 'פנטהאוז'), { nil: null }),
  condition: fc.option(fc.constantFrom('משופץ', 'שמור'), { nil: null }),
  has_safe_room: fc.option(fc.boolean(), { nil: null }),
  has_elevator: fc.option(fc.boolean(), { nil: null }),
  has_parking: fc.option(fc.boolean(), { nil: null }),
  has_balcony: fc.option(fc.boolean(), { nil: null }),
});

describe('compDistance', () => {
  test.prop([featuresArb, featuresArb])('is symmetric for all feature pairs', (a, b) => {
    expect(compDistance(a, b)).toBeCloseTo(compDistance(b, a), 10);
  });

  test.prop([featuresArb])('a fully-known property is nearest to itself', (f) => {
    // With no nulls, self-distance is exactly 0 (all terms vanish); with nulls
    // the neutral penalties are still identical, so self is never beaten.
    const self = compDistance(f, f);
    const other = compDistance(f, { ...f, rooms: (f.rooms ?? 3) + 3 });
    expect(self).toBeLessThanOrEqual(other + 1e-9);
  });

  test('identical fully-specified features have zero distance', () => {
    // Every field non-null: no neutral penalties, so self-distance is exactly 0.
    const f: CompFeatures = featuresOfDeal(
      deal({
        condition: 'משופץ',
        has_safe_room: true,
        has_elevator: true,
        has_parking: true,
        has_balcony: true,
      }),
    );
    expect(compDistance(f, f)).toBe(0);
  });
});

describe('computeComps', () => {
  test.prop([
    fc.array(
      fc.record({
        rooms: fc.integer({ min: 2, max: 6 }),
        size_sqm: fc.integer({ min: 40, max: 200 }),
        price: fc.integer({ min: 500_000, max: 8_000_000 }),
      }),
      { minLength: 0, maxLength: 40 },
    ),
  ])('comps ⊆ store, bounded by K and the city pool', (rows) => {
    const deals = rows.map((r) =>
      deal({ rooms: r.rooms, size_sqm: r.size_sqm, price_nis: r.price }),
    );
    const store = new DealStore(deals);
    const ids = new Set(store.deals.map((d) => d.deal_id));
    const spec: CompsAttributes = { city: 'חולון', rooms: 4, size_sqm: 90 };
    const r = computeComps(store, spec);

    // every returned comp is a real row from the store
    for (const c of r.comps) expect(ids.has(c.deal_id)).toBe(true);
    // bounded by K and never more than the candidate pool
    expect(r.comps.length).toBeLessThanOrEqual(BROKER_COMPS_K);
    expect(r.comps.length).toBeLessThanOrEqual(r.compCount);
    // enoughData tracks the sample floor
    expect(r.enoughData).toBe(r.comps.length >= MIN_SAMPLE);
    // comps are ordered by non-decreasing distance to the subject
    const subjectRooms = 4;
    const subjectSize = 90;
    const dists = r.comps.map((c) =>
      compDistance(
        {
          rooms: subjectRooms,
          size_sqm: subjectSize,
          year_built: null,
          neighborhood: null,
          property_type: null,
          condition: null,
          has_safe_room: null,
          has_elevator: null,
          has_parking: null,
          has_balcony: null,
        },
        featuresOfDeal(c),
      ),
    );
    for (let i = 1; i < dists.length; i++) {
      expect(dists[i - 1] as number).toBeLessThanOrEqual((dists[i] as number) + 1e-9);
    }
  });

  test('no city -> empty pool, not enough data', () => {
    const store = new DealStore(Array.from({ length: 10 }, () => deal({})));
    const r = computeComps(store, { rooms: 4, size_sqm: 90 });
    expect(r.compCount).toBe(0);
    expect(r.comps).toHaveLength(0);
    expect(r.enoughData).toBe(false);
    expect(r.estimatedValue).toBeNull();
  });

  test('ranks the nearest by size/rooms and estimates from the comp median', () => {
    // five near comps at ~22,222 ₪/sqm (90 sqm, 2.0M) plus far-off noise
    const near = Array.from({ length: 6 }, () =>
      deal({ rooms: 4, size_sqm: 90, price_nis: 2_000_000 }),
    );
    const far = Array.from({ length: 6 }, () =>
      deal({ rooms: 2, size_sqm: 45, price_nis: 1_100_000 }),
    );
    const store = new DealStore([...far, ...near]);
    const r = computeComps(store, { city: 'חולון', rooms: 4, size_sqm: 90 }, 6);
    expect(r.enoughData).toBe(true);
    // the six nearest should all be the 90-sqm/4-room comps
    expect(r.comps.every((c) => c.size_sqm === 90 && c.rooms === 4)).toBe(true);
    expect(r.medianPpsqm).toBe(Math.round(2_000_000 / 90));
    expect(r.estimatedValue).toBe(Math.round((r.medianPpsqm as number) * 90));
  });
});
