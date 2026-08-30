import type { Deal, PricingInput } from '@deallens/shared';
import { fc, test } from '@fast-check/vitest';
import { describe, expect } from 'vitest';
import { computePricing } from '../src/engine/seller.ts';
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

/** A city pool of `n` priceable comps at ~20,000 ₪/sqm (90 sqm, 1.8M). */
function pool(n: number, over: Partial<Deal> = {}): Deal[] {
  return Array.from({ length: n }, (_, i) =>
    deal({ price_nis: 1_800_000 + i * 10_000, size_sqm: 90, ...over }),
  );
}

const base: PricingInput = { city: 'חולון', size_sqm: 90 };

describe('computePricing — not enough data', () => {
  test('n<5 comps -> insufficient, no estimate, never fabricated', () => {
    const store = new DealStore(pool(3));
    const r = computePricing(store, base);
    expect(r.enoughData).toBe(false);
    expect(r.mode).toBe('insufficient');
    expect(r.estimate).toBeNull();
    expect(r.low).toBeNull();
    expect(r.high).toBeNull();
    expect(r.comps).toBe(3);
    expect(r.compScope).toBe('none');
  });

  test('unknown city -> insufficient', () => {
    const store = new DealStore(pool(20));
    const r = computePricing(store, { city: 'עיר לא קיימת', size_sqm: 90 });
    expect(r.enoughData).toBe(false);
    expect(r.estimate).toBeNull();
  });
});

describe('computePricing — bounds & band', () => {
  test.prop([fc.integer({ min: 5, max: 60 }), fc.integer({ min: 20, max: 400 })])(
    'estimate lies inside its confidence band for all pool sizes / property sizes',
    (n, size) => {
      const store = new DealStore(pool(n));
      const r = computePricing(store, { city: 'חולון', size_sqm: size });
      expect(r.enoughData).toBe(true);
      // biome-ignore lint/style/noNonNullAssertion: enoughData guarantees non-null
      const [lo, est, hi] = [r.low!, r.estimate!, r.high!];
      expect(lo).toBeLessThanOrEqual(est);
      expect(est).toBeLessThanOrEqual(hi);
      expect(est).toBeGreaterThan(0);
      // bandWidthPct is consistent with the reported bounds
      expect(r.bandWidthPct).toBeCloseTo((hi - lo) / est, 2);
    },
  );

  test('confidence bucket widens as the band widens', () => {
    // tight, homogeneous pool -> tight band
    const tight = computePricing(new DealStore(pool(30, { price_nis: 1_800_000 })), base);
    expect(tight.confidence).toBe('tight');
    // scattered pool -> wider band, less assertive
    const scattered = new DealStore(
      Array.from({ length: 30 }, (_, i) =>
        deal({ price_nis: 900_000 + i * 120_000, size_sqm: 90 }),
      ),
    );
    const wide = computePricing(scattered, base);
    expect(wide.bandWidthPct as number).toBeGreaterThan(tight.bandWidthPct as number);
  });
});

describe('computePricing — monotonicity of the hedonic adjustments', () => {
  const store = () => new DealStore(pool(30));

  test('estimate is monotonic increasing in size', () => {
    const small = computePricing(store(), { city: 'חולון', size_sqm: 60 });
    const big = computePricing(store(), { city: 'חולון', size_sqm: 120 });
    expect(big.estimate as number).toBeGreaterThan(small.estimate as number);
  });

  test('better condition never lowers the estimate', () => {
    const poor = computePricing(store(), { ...base, condition: 'דורש שיפוץ' });
    const good = computePricing(store(), { ...base, condition: 'חדש מקבלן' });
    expect(good.estimate as number).toBeGreaterThan(poor.estimate as number);
  });

  test('newer building year raises the estimate', () => {
    const old = computePricing(store(), { ...base, year_built: 1970 });
    const recent = computePricing(store(), { ...base, year_built: 2020 });
    expect(recent.estimate as number).toBeGreaterThan(old.estimate as number);
  });

  test.prop([
    fc.constantFrom('has_elevator', 'has_parking', 'has_balcony', 'has_safe_room') as fc.Arbitrary<
      'has_elevator' | 'has_parking' | 'has_balcony' | 'has_safe_room'
    >,
  ])('adding any amenity never lowers the estimate', (amenity) => {
    const without = computePricing(store(), base);
    const with_ = computePricing(store(), { ...base, [amenity]: true });
    expect(with_.estimate as number).toBeGreaterThanOrEqual(without.estimate as number);
  });
});

describe('computePricing — comp scope', () => {
  test('prefers the neighborhood pool when it clears the sample floor', () => {
    const inHood = pool(8, { neighborhood: 'רסקו' });
    const elsewhere = pool(20, { neighborhood: 'קריית שרת' });
    const store = new DealStore([...inHood, ...elsewhere]);
    const r = computePricing(store, { city: 'חולון', neighborhood: 'רסקו', size_sqm: 90 });
    expect(r.compScope).toBe('neighborhood');
    expect(r.comps).toBe(8);
  });

  test('falls back to the city pool when the neighborhood is thin', () => {
    const inHood = pool(2, { neighborhood: 'רסקו' });
    const elsewhere = pool(20, { neighborhood: 'קריית שרת' });
    const store = new DealStore([...inHood, ...elsewhere]);
    const r = computePricing(store, { city: 'חולון', neighborhood: 'רסקו', size_sqm: 90 });
    expect(r.compScope).toBe('city');
    expect(r.comps).toBe(22);
  });
});
