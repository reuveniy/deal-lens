import type { ListingInput } from '@deallens/shared';
import { fc, test } from '@fast-check/vitest';
import { describe, expect } from 'vitest';
import { areaMedianPpsqm, generateListing } from '../src/engine/listing.ts';
import { DealStore } from '../src/engine/store.ts';

type Locale = 'he' | 'en';

// The amenity flags and the exact labels the generator is allowed to emit for
// each, per locale. The test mirrors the engine's own mapping so it can assert a
// label appears iff its flag is explicitly true.
const AMENITY = ['has_safe_room', 'has_elevator', 'has_parking', 'has_balcony'] as const;
const LABEL: Record<Locale, Record<(typeof AMENITY)[number], string>> = {
  he: { has_safe_room: 'ממ"ד', has_elevator: 'מעלית', has_parking: 'חניה', has_balcony: 'מרפסת' },
  en: {
    has_safe_room: 'safe room',
    has_elevator: 'elevator',
    has_parking: 'parking',
    has_balcony: 'balcony',
  },
};

// The whole generated surface a claim could hide in.
function surface(r: ReturnType<typeof generateListing>): string {
  return [
    r.headline,
    ...r.body,
    ...r.features,
    r.priceLine ?? '',
    r.areaContext ?? '',
    r.text,
  ].join('\n');
}

// Amenity flags are tri-state: true / false / omitted. This arbitrary exercises
// all three so "false" and "unknown" are both covered by the never-appears rule.
const triBool = fc.constantFrom<boolean | undefined>(true, false, undefined);

const inputArb: fc.Arbitrary<ListingInput> = fc.record(
  {
    city: fc.option(fc.constantFrom('חולון', 'תל אביב-יפו', 'אורנית'), { nil: undefined }),
    neighborhood: fc.option(fc.constantFrom('ק. שרת', 'המשתלה'), { nil: undefined }),
    property_type: fc.option(fc.constantFrom('דירה', 'פנטהאוז', 'זרזיר'), { nil: undefined }),
    rooms: fc.option(fc.integer({ min: 1, max: 8 }), { nil: undefined }),
    size_sqm: fc.option(fc.integer({ min: 20, max: 300 }), { nil: undefined }),
    floor: fc.option(fc.integer({ min: 0, max: 30 }), { nil: undefined }),
    total_floors: fc.option(fc.integer({ min: 0, max: 40 }), { nil: undefined }),
    year_built: fc.option(fc.integer({ min: 1950, max: 2026 }), { nil: undefined }),
    condition: fc.option(fc.constantFrom('משופץ', 'שמור', 'דורש שיפוץ', 'לא-ידוע'), {
      nil: undefined,
    }),
    has_elevator: triBool,
    has_parking: triBool,
    has_balcony: triBool,
    has_safe_room: triBool,
    askingPrice: fc.option(fc.integer({ min: 500_000, max: 9_000_000 }), { nil: undefined }),
  },
  { requiredKeys: [] },
);

describe('generateListing — truth constraint', () => {
  for (const locale of ['he', 'en'] as const) {
    test.prop([inputArb])(
      `[${locale}] a false/unknown amenity never appears; a true one always does`,
      (input) => {
        const r = generateListing(input, locale, null);
        const text = surface(r);

        for (const key of AMENITY) {
          const label = LABEL[locale][key];
          if (input[key] === true) {
            // a true amenity is always advertised — in the bullet list and the prose
            expect(r.features.some((f) => f.includes(label))).toBe(true);
            expect(text).toContain(label);
          } else {
            // false or unknown: the amenity is never mentioned, anywhere
            expect(text.includes(label)).toBe(false);
            expect(r.features.some((f) => f.includes(label))).toBe(false);
          }
        }
      },
    );

    test.prop([inputArb])(
      `[${locale}] never claims "renovated" unless the condition says so`,
      (input) => {
        const r = generateListing(input, locale, null);
        const text = surface(r);
        const renovatedWord = locale === 'en' ? 'renovated' : 'משופץ';
        if (input.condition !== 'משופץ') {
          expect(text.toLowerCase().includes(renovatedWord.toLowerCase())).toBe(false);
        }
      },
    );
  }

  test('a fully-specified property renders every true amenity and the price', () => {
    const input: ListingInput = {
      city: 'תל אביב-יפו',
      neighborhood: 'המשתלה',
      property_type: 'דירה',
      rooms: 4,
      size_sqm: 95,
      floor: 3,
      total_floors: 6,
      year_built: 2015,
      condition: 'משופץ',
      has_elevator: true,
      has_parking: true,
      has_balcony: false, // explicitly false — must be omitted
      has_safe_room: true,
      askingPrice: 3_450_000,
    };
    const r = generateListing(input, 'he', 47_900);
    expect(r.features).toEqual(['ממ"ד', 'מעלית', 'חניה']);
    expect(r.features).not.toContain('מרפסת');
    expect(r.text).not.toContain('מרפסת');
    expect(r.priceLine).toContain('3,450,000');
    expect(r.areaContext).toContain('47,900');
    expect(r.text).toContain('משופץ');
  });

  test('an empty input still produces a headline and never throws', () => {
    const r = generateListing({}, 'he', null);
    expect(typeof r.headline).toBe('string');
    expect(r.headline.length).toBeGreaterThan(0);
    expect(r.features).toEqual([]);
    expect(r.priceLine).toBeNull();
    expect(r.areaContext).toBeNull();
  });
});

describe('areaMedianPpsqm', () => {
  test('returns the neighborhood rollup median, rounded; null without a city', () => {
    const deals = [
      { city: 'חולון', neighborhood: 'ק. שרת', size_sqm: 100, price_nis: 2_000_000 },
      { city: 'חולון', neighborhood: 'ק. שרת', size_sqm: 100, price_nis: 2_200_000 },
    ].map((d, i) => makeDeal(d, i));
    const store = new DealStore(deals);

    expect(areaMedianPpsqm(store, {})).toBeNull();
    const m = areaMedianPpsqm(store, { city: 'חולון', neighborhood: 'ק. שרת' });
    expect(m).not.toBeNull();
    expect(Number.isInteger(m)).toBe(true);
  });
});

function makeDeal(
  over: { city: string; neighborhood: string; size_sqm: number; price_nis: number },
  i: number,
) {
  return {
    deal_id: `L-${i}`,
    city: over.city,
    settlement_code: null,
    neighborhood: over.neighborhood,
    street: null,
    property_type: 'דירה',
    rooms: 4,
    size_sqm: over.size_sqm,
    floor: null,
    total_floors: null,
    year_built: 2000,
    condition: null,
    has_elevator: null,
    has_parking: null,
    has_balcony: null,
    has_safe_room: null,
    deal_date: '2026-01-01',
    price_nis: over.price_nis,
    price_per_sqm: null,
    source: 'רשות המסים',
    price_per_sqm_calc: null,
  };
}
