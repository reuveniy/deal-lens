import { type Deal, MIN_SAMPLE, type QuerySpec, isPriceable } from '@deallens/shared';
import { fc, test } from '@fast-check/vitest';
import { describe, expect } from 'vitest';
import { poisonResult } from '../src/antiscrape/poison.ts';
import { executeQuery, matchesSpec } from '../src/engine/query.ts';
import { median } from '../src/engine/stats.ts';
import { DealStore } from '../src/engine/store.ts';
import { fallbackCompile } from '../src/llm/fallback.ts';
import { contextPack, isGrounded } from '../src/llm/provider.ts';

const cityArb = fc.constantFrom('תל אביב-יפו', 'חולון', 'פתח תקווה', 'אורנית');
const dealArb: fc.Arbitrary<Deal> = fc.record({
  deal_id: fc.uuid(),
  city: fc.option(cityArb, { nil: null }),
  settlement_code: fc.constant(null),
  neighborhood: fc.option(fc.constantFrom('המשתלה', 'מרכז'), { nil: null }),
  street: fc.constant(null),
  property_type: fc.option(fc.constantFrom('דירה', 'בית פרטי'), { nil: null }),
  rooms: fc.option(fc.double({ min: 1, max: 8, noNaN: true }), { nil: null }),
  size_sqm: fc.option(fc.integer({ min: 20, max: 300 }), { nil: null }),
  floor: fc.constant(null),
  total_floors: fc.constant(null),
  year_built: fc.option(fc.integer({ min: 1950, max: 2026 }), { nil: null }),
  condition: fc.option(fc.constantFrom('משופץ', 'דורש שיפוץ'), { nil: null }),
  has_elevator: fc.option(fc.boolean(), { nil: null }),
  has_parking: fc.option(fc.boolean(), { nil: null }),
  has_balcony: fc.option(fc.boolean(), { nil: null }),
  has_safe_room: fc.option(fc.boolean(), { nil: null }),
  deal_date: fc.option(
    fc
      .date({ min: new Date('2015-01-01'), max: new Date('2026-08-29'), noInvalidDate: true })
      .map((d) => d.toISOString().slice(0, 10)),
    { nil: null },
  ),
  price_nis: fc.option(fc.integer({ min: 200_000, max: 15_000_000 }), { nil: null }),
  price_per_sqm: fc.constant(null),
  source: fc.constant('רשות המסים'),
  price_per_sqm_calc: fc.option(fc.integer({ min: 1000, max: 100_000 }), { nil: null }),
});

const specArb: fc.Arbitrary<QuerySpec> = fc.record(
  {
    city: cityArb,
    rooms_min: fc.double({ min: 1, max: 6, noNaN: true }),
    rooms_max: fc.double({ min: 1, max: 8, noNaN: true }),
    price_max: fc.integer({ min: 500_000, max: 12_000_000 }),
    has_safe_room: fc.boolean(),
    months_back: fc.integer({ min: 1, max: 120 }),
    condition: fc.constantFrom('משופץ', 'דורש שיפוץ'),
  },
  { requiredKeys: [] },
);

const NOW = new Date('2026-08-29T12:00:00Z');

describe('executeQuery', () => {
  test.prop([fc.array(dealArb, { maxLength: 100 }), specArb])(
    'results are exactly the matching subset and aggregates equal a naive recompute',
    (deals, spec) => {
      const store = new DealStore(deals);
      const result = executeQuery(store, spec, NOW);

      const naive = deals.filter((d) => matchesSpec(d, spec, NOW));
      expect(result.totalMatches).toBe(naive.length);
      for (const d of result.deals) expect(naive).toContainEqual(d);

      const priceable = naive.filter(isPriceable);
      expect(result.aggregates.count).toBe(priceable.length);
      expect(result.aggregates.medianPrice).toBe(
        median(priceable.map((d) => d.price_nis as number)),
      );
      expect(result.enoughData).toBe(priceable.length >= MIN_SAMPLE);
    },
  );

  test.prop([fc.array(dealArb, { maxLength: 80 })])(
    'every returned deal satisfies every constraint of the spec',
    (deals) => {
      const spec: QuerySpec = { rooms_min: 3, price_max: 5_000_000, has_safe_room: true };
      const store = new DealStore(deals);
      for (const d of executeQuery(store, spec, NOW).deals) {
        expect(d.rooms).not.toBeNull();
        expect(d.rooms as number).toBeGreaterThanOrEqual(3);
        expect(d.price_nis === null || d.price_nis <= 5_000_000).toBe(true);
        expect(d.has_safe_room).toBe(true);
      }
    },
  );
});

describe('poisonResult', () => {
  test.prop([fc.array(dealArb, { minLength: 1, maxLength: 40 }), fc.string({ minLength: 1 })])(
    'is deterministic per client, changes priced deals, and stays plausible (±12%)',
    (deals, clientId) => {
      const store = new DealStore(deals);
      const result = executeQuery(store, {}, NOW);
      const a = poisonResult(result, clientId);
      const b = poisonResult(result, clientId);
      expect(a).toEqual(b); // self-consistent for the scraper
      for (let i = 0; i < result.deals.length; i++) {
        const real = result.deals[i] as Deal;
        const fake = a.deals[i] as Deal;
        if (real.price_nis === null) continue;
        expect(fake.price_nis).not.toBeNull();
        const ratio = (fake.price_nis as number) / real.price_nis;
        expect(ratio).toBeGreaterThan(0.87);
        expect(ratio).toBeLessThan(1.13);
        expect(fake.price_nis).not.toBe(real.price_nis);
      }
    },
  );
});

describe('fallbackCompile', () => {
  test('parses the common Hebrew question shapes', () => {
    const cities = ['תל אביב-יפו', 'חולון', 'באר שבע'];
    const spec = fallbackCompile(
      'כמה עולה 4 חדרים עם ממ"ד בחולון עד 2.5 מיליון בשנה האחרונה?',
      cities,
    );
    expect(spec).toEqual({
      city: 'חולון',
      rooms_min: 4,
      rooms_max: 4,
      price_max: 2_500_000,
      has_safe_room: true,
      months_back: 12,
    });
  });

  test.prop([fc.string({ maxLength: 200 })])('never throws on arbitrary input', (q) => {
    fallbackCompile(q, ['תל אביב-יפו']);
  });
});

describe('grounding post-check', () => {
  test.prop([fc.array(dealArb, { maxLength: 30 })])(
    'accepts narrations built from pack numbers and rejects invented ones',
    (deals) => {
      const store = new DealStore(deals);
      const result = executeQuery(store, {}, NOW);
      const pack = contextPack(result);
      const count = result.aggregates.count;
      expect(isGrounded(`נמצאו ${count} עסקאות רלוונטיות.`, pack)).toBe(true);
      expect(isGrounded('המחיר החציוני הוא 123456789 ש"ח.', pack)).toBe(false);
    },
  );
});
