import type { Deal, EquityRadarInput } from '@deallens/shared';
import { fc, test } from '@fast-check/vitest';
import { describe, expect } from 'vitest';
import { baseAssetId, screenEquity } from '../src/engine/investEquity.ts';
import { DealStore } from '../src/engine/store.ts';

const NOW = new Date('2026-08-30T00:00:00Z');

function deal(over: Partial<Deal> & { deal_id: string }): Deal {
  return {
    city: 'חולון',
    settlement_code: null,
    neighborhood: 'מרכז',
    street: null,
    property_type: 'דירה',
    rooms: 4,
    size_sqm: 100,
    floor: null,
    total_floors: null,
    year_built: null,
    condition: null,
    has_elevator: null,
    has_parking: null,
    has_balcony: null,
    has_safe_room: null,
    deal_date: '2024-01-01',
    price_nis: 5_000_000,
    price_per_sqm: null,
    source: 'רשות המסים',
    price_per_sqm_calc: null,
    ...over,
  };
}

/** Six well-sampled comps at 50,000 ₪/sqm (100 sqm, 5M) in one cohort. */
function comps(city: string, hood: string): Deal[] {
  return Array.from({ length: 6 }, (_, i) =>
    deal({
      deal_id: `C${city}-${i}`,
      city,
      neighborhood: hood,
      price_nis: 5_000_000,
      size_sqm: 100,
      deal_date: '2024-06-01',
    }),
  );
}

describe('baseAssetId', () => {
  test('strips the -P1/-P2 prior-sale suffix, groups an asset history', () => {
    expect(baseAssetId('N5000-0100')).toBe('N5000-0100');
    expect(baseAssetId('N5000-0100-P1')).toBe('N5000-0100');
    expect(baseAssetId('N5000-0100-P2')).toBe('N5000-0100');
    // a base id that itself contains a hyphen is preserved apart from the suffix
    expect(baseAssetId('madlan-42')).toBe('madlan-42');
  });
});

describe('screenEquity worked examples', () => {
  test('groups an asset by base id; the most-recent sale is the owner acquisition', () => {
    const store = new DealStore([
      ...comps('חולון', 'מרכז'),
      // one asset, three recorded sales sharing the base id N1-0001. The current
      // owner acquired at the LATEST sale (2012, 2.1M) and has held ~14 years.
      deal({ deal_id: 'N1-0001', deal_date: '2012-02-01', price_nis: 2_100_000 }), // latest
      deal({ deal_id: 'N1-0001-P1', deal_date: '2008-05-01', price_nis: 1_400_000 }),
      deal({ deal_id: 'N1-0001-P2', deal_date: '2004-03-01', price_nis: 900_000 }), // earliest
    ]);
    const r = screenEquity(store, {}, NOW);
    const lead = r.leads.find((l) => l.asset.deal_id === 'N1-0001');
    expect(lead).toBeDefined();
    // the latest sale (2012, 2.1M) is the current owner's purchase
    expect(lead?.originalDeal.deal_id).toBe('N1-0001');
    expect(lead?.originalPrice).toBe(2_100_000);
    expect(lead?.originalYear).toBe(2012);
    expect(lead?.salesCount).toBe(3);
    // est current value = area median ppsqm (50,000) × size (100)
    expect(lead?.areaMedianPpsqm).toBe(50_000);
    expect(lead?.estCurrentValue).toBe(5_000_000);
    expect(lead?.equityGain).toBe(2_900_000);
    expect(lead?.enoughData).toBe(true);
    // the engine never fabricates a thesis — that is the route's job
    expect(lead?.thesis).toBeNull();
    expect(lead?.thesisMode).toBe('none');
  });

  test('a single-sale asset (no prior sale) never becomes a lead', () => {
    const store = new DealStore([
      ...comps('חולון', 'מרכז'),
      deal({ deal_id: 'N2-0002', deal_date: '2004-01-01', price_nis: 800_000 }),
    ]);
    const r = screenEquity(store, {}, NOW);
    expect(r.leads.some((l) => l.asset.deal_id === 'N2-0002')).toBe(false);
    expect(r.assetsWithHistory).toBe(0);
  });

  test('a thin area yields a lead flagged not-enough-data', () => {
    const store = new DealStore([
      // a long-held asset bought cheap in 2013, with an older prior sale
      deal({
        deal_id: 'N3-0003',
        city: 'אורנית',
        neighborhood: 'הר',
        deal_date: '2013-01-01',
        price_nis: 1_500_000,
      }),
      deal({
        deal_id: 'N3-0003-P1',
        city: 'אורנית',
        neighborhood: 'הר',
        deal_date: '2008-01-01',
        price_nis: 1_000_000,
      }),
      // two recent expensive sales lift the area median but keep the cohort < 5
      deal({ deal_id: 'N3-0009', city: 'אורנית', neighborhood: 'הר', price_nis: 5_000_000 }),
      deal({ deal_id: 'N3-0010', city: 'אורנית', neighborhood: 'הר', price_nis: 5_000_000 }),
    ]);
    const r = screenEquity(store, {}, NOW);
    const lead = r.leads.find((l) => l.asset.deal_id === 'N3-0003');
    expect(lead).toBeDefined();
    expect(lead?.enoughData).toBe(false);
    expect(lead?.areaSample).toBeLessThan(5);
  });

  test('the minYearsHeld filter excludes short holds', () => {
    const store = new DealStore([
      ...comps('חולון', 'מרכז'),
      deal({ deal_id: 'N4-0004', deal_date: '2024-01-01', price_nis: 4_500_000 }),
      // bought only ~2 years before NOW -> excluded by the 8-year default
      deal({ deal_id: 'N4-0004-P1', deal_date: '2024-06-01', price_nis: 3_000_000 }),
    ]);
    expect(screenEquity(store, {}, NOW).leads.some((l) => l.asset.deal_id === 'N4-0004')).toBe(
      false,
    );
  });
});

// A pool of assets, each with a prior sale, spread across a few cohorts. The
// current owner's purchase (the LATEST sale) is old — a long hold — with an even
// older prior sale before it.
interface AssetSpec {
  city: string;
  hood: string;
  size: number;
  buyPrice: number; // the current owner's purchase price
  buyYear: number; // year of that purchase (old — long-held)
}
const assetArb: fc.Arbitrary<AssetSpec> = fc.record({
  city: fc.constantFrom('חולון', 'תל אביב-יפו'),
  hood: fc.constantFrom('מרכז', 'צפון'),
  size: fc.integer({ min: 30, max: 200 }),
  buyPrice: fc.integer({ min: 200_000, max: 3_000_000 }),
  buyYear: fc.integer({ min: 2002, max: 2015 }),
});

function storeFrom(assets: AssetSpec[]): DealStore {
  const deals: Deal[] = [];
  for (const [i, a] of assets.entries()) {
    deals.push(
      // the current owner's purchase = the most recent sale
      deal({
        deal_id: `A${i}`,
        city: a.city,
        neighborhood: a.hood,
        size_sqm: a.size,
        price_nis: a.buyPrice,
        deal_date: `${a.buyYear}-01-01`,
      }),
      // an older prior sale (cheaper) — gives the asset a sale history
      deal({
        deal_id: `A${i}-P1`,
        city: a.city,
        neighborhood: a.hood,
        size_sqm: a.size,
        price_nis: Math.round(a.buyPrice * 0.6),
        deal_date: `${a.buyYear - 4}-01-01`,
      }),
    );
  }
  return deals.length === 0 ? new DealStore([]) : new DealStore(deals);
}

const poolArb = fc.array(assetArb, { minLength: 0, maxLength: 40 });

describe('screenEquity invariants', () => {
  test.prop([poolArb])('leads and their deals are all drawn from the store', (assets) => {
    const store = storeFrom(assets);
    const ids = new Set(store.deals.map((d) => d.deal_id));
    const r = screenEquity(store, {}, NOW);
    for (const l of r.leads) {
      expect(ids.has(l.asset.deal_id)).toBe(true);
      expect(ids.has(l.originalDeal.deal_id)).toBe(true);
      // the original shares the asset's base id (same physical asset)
      expect(baseAssetId(l.originalDeal.deal_id)).toBe(baseAssetId(l.asset.deal_id));
      expect(l.salesCount).toBeGreaterThanOrEqual(2);
    }
  });

  test.prop([poolArb])('equity math is internally consistent and meaningful', (assets) => {
    const store = storeFrom(assets);
    const r = screenEquity(store, {}, NOW);
    for (const l of r.leads) {
      expect(l.estCurrentValue).toBe(Math.round(l.areaMedianPpsqm * (l.asset.size_sqm as number)));
      expect(l.equityGain).toBe(l.estCurrentValue - l.originalPrice);
      expect(l.gainPct).toBe(Math.round((l.equityGain / l.originalPrice) * 1000) / 10);
      // only long-held, positively-appreciating leads surface
      expect(l.equityGain).toBeGreaterThan(0);
      expect(l.gainPct).toBeGreaterThanOrEqual(20);
      expect(l.yearsHeld).toBeGreaterThanOrEqual(8);
    }
  });

  test.prop([poolArb])('ranking is enoughData-first then equity-gain-descending', (assets) => {
    const store = storeFrom(assets);
    const r = screenEquity(store, {}, NOW);
    let prev: (typeof r.leads)[number] | null = null;
    for (const cur of r.leads) {
      if (prev) {
        expect(Number(prev.enoughData)).toBeGreaterThanOrEqual(Number(cur.enoughData));
        if (prev.enoughData === cur.enoughData) {
          expect(prev.equityGain).toBeGreaterThanOrEqual(cur.equityGain);
        }
      }
      prev = cur;
    }
    expect(r.leads.length).toBeLessThanOrEqual(12);
  });

  test.prop([poolArb, fc.integer({ min: 0, max: 40 })])(
    'the minYearsHeld filter is respected',
    (assets, minYearsHeld) => {
      const store = storeFrom(assets);
      const input: EquityRadarInput = { minYearsHeld };
      for (const l of screenEquity(store, input, NOW).leads) {
        expect(l.yearsHeld).toBeGreaterThanOrEqual(minYearsHeld);
      }
    },
  );
});
