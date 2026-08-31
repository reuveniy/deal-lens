import type { Deal, FlipOpportunity, FlipScreenerInput } from '@deallens/shared';
import { fc, test } from '@fast-check/vitest';
import { describe, expect } from 'vitest';
import { screenFlips } from '../src/engine/invest.ts';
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
    deal_date: '2026-01-01',
    price_nis: 2_000_000,
    price_per_sqm: null,
    source: 'רשות המסים',
    price_per_sqm_calc: null,
    ...over,
  };
}

// A generated pool of priceable deals spread across a few cohorts, so area
// medians actually form. deal_id is index-unique.
interface Spec {
  city: string;
  neighborhood: string | null;
  size_sqm: number;
  price_nis: number;
  condition: string | null;
}

const dealSpec: fc.Arbitrary<Spec> = fc.record({
  city: fc.constantFrom('חולון', 'תל אביב-יפו'),
  neighborhood: fc.constantFrom<string | null>('צפון', 'מרכז', null),
  size_sqm: fc.integer({ min: 30, max: 200 }),
  price_nis: fc.integer({ min: 500_000, max: 9_000_000 }),
  condition: fc.constantFrom<string | null>(null, 'משופץ', 'דורש שיפוץ'),
});

function storeFrom(specs: Spec[]): DealStore {
  return new DealStore(specs.map((s, i) => deal({ ...s, deal_id: `G-${i}` })));
}

const poolArb = fc.array(dealSpec, { minLength: 0, maxLength: 60 });

describe('screenFlips invariants', () => {
  test.prop([poolArb])('opportunities and comps are all drawn from the store', (specs) => {
    const store = storeFrom(specs);
    const ids = new Set(store.deals.map((d) => d.deal_id));
    const r = screenFlips(store, {});
    for (const o of r.opportunities) {
      expect(ids.has(o.deal.deal_id)).toBe(true);
      for (const c of o.comps) expect(ids.has(c.deal_id)).toBe(true);
      // a comp is never the candidate itself
      expect(o.comps.some((c) => c.deal_id === o.deal.deal_id)).toBe(false);
    }
  });

  // Regression (seed -881425895, path "70:2:0:5:6:8:13:12:12:12:12:13:13"):
  // two near-identical deals (₪500,000 vs ₪500,001 for the same 37sqm) made the
  // cheaper one an "opportunity" an epsilon below the median — 0% discount once
  // rounded, and rounded dealPpsqm equal to the rounded median.
  test('an epsilon below the area median is not an opportunity', () => {
    const specs: Spec[] = [
      {
        city: 'תל אביב-יפו',
        neighborhood: 'צפון',
        size_sqm: 37,
        price_nis: 500_000,
        condition: null,
      },
      {
        city: 'תל אביב-יפו',
        neighborhood: 'צפון',
        size_sqm: 37,
        price_nis: 500_001,
        condition: null,
      },
    ];
    const r = screenFlips(storeFrom(specs), {});
    expect(r.opportunities).toHaveLength(0);
  });

  test.prop([poolArb])('every opportunity is undervalued vs its area median', (specs) => {
    const store = storeFrom(specs);
    const r = screenFlips(store, {});
    for (const o of r.opportunities) {
      expect(o.dealPpsqm).toBeLessThan(o.areaMedianPpsqm);
      expect(o.discountPct).toBeGreaterThan(0);
      // the resale target never dips below the area median
      expect(o.targetPpsqm).toBeGreaterThanOrEqual(o.areaMedianPpsqm);
    }
  });

  test.prop([poolArb])('ROI math is internally consistent', (specs) => {
    const store = storeFrom(specs);
    const r = screenFlips(store, {});
    for (const o of r.opportunities) {
      const price = o.deal.price_nis as number;
      const totalInvested = price + o.renovationCost + o.transactionCosts;
      expect(o.estProfit).toBe(o.estResaleValue - totalInvested);
      expect(o.roiPct).toBe(Math.round((o.estProfit / totalInvested) * 1000) / 10);
      expect(Number.isFinite(o.roiPct)).toBe(true);
    }
  });

  test.prop([poolArb])('ranking is enoughData-first then ROI-descending', (specs) => {
    const store = storeFrom(specs);
    const r = screenFlips(store, {});
    let prev: FlipOpportunity | null = null;
    for (const cur of r.opportunities) {
      if (prev) {
        // enoughData=true sorts before enoughData=false
        expect(Number(prev.enoughData)).toBeGreaterThanOrEqual(Number(cur.enoughData));
        // within the same data tier, ROI is non-increasing
        if (prev.enoughData === cur.enoughData) {
          expect(prev.roiPct).toBeGreaterThanOrEqual(cur.roiPct);
        }
      }
      prev = cur;
    }
    expect(r.opportunities.length).toBeLessThanOrEqual(12);
  });

  test.prop([
    poolArb,
    fc.integer({ min: 500_000, max: 9_000_000 }),
    fc.integer({ min: -50, max: 100 }),
  ])('budget and ROI filters are respected', (specs, maxBudget, minRoiPct) => {
    const store = storeFrom(specs);
    const input: FlipScreenerInput = { maxBudget, minRoiPct };
    const r = screenFlips(store, input);
    for (const o of r.opportunities) {
      expect(o.deal.price_nis as number).toBeLessThanOrEqual(maxBudget);
      expect(o.roiPct).toBeGreaterThanOrEqual(minRoiPct);
    }
  });
});

describe('screenFlips worked examples', () => {
  test('an undervalued deal in a well-sampled area surfaces with a positive discount', () => {
    // 6 comps at 50,000 ₪/sqm (90 sqm, 4.5M) + one clearly cheap deal at 30,000
    const comps = Array.from({ length: 6 }, (_, i) =>
      deal({
        deal_id: `C-${i}`,
        city: 'חולון',
        neighborhood: 'מרכז',
        price_nis: 4_500_000,
        size_sqm: 90,
      }),
    );
    const bargain = deal({
      deal_id: 'BARGAIN',
      city: 'חולון',
      neighborhood: 'מרכז',
      price_nis: 2_700_000,
      size_sqm: 90,
    });
    const r = screenFlips(new DealStore([...comps, bargain]), {});
    const top = r.opportunities.find((o) => o.deal.deal_id === 'BARGAIN');
    expect(top).toBeDefined();
    expect(top?.enoughData).toBe(true);
    expect(top?.dealPpsqm).toBe(30_000);
    expect(top?.areaMedianPpsqm).toBe(50_000);
    expect(top?.discountPct).toBeGreaterThan(0);
    expect(top?.estProfit).toBeGreaterThan(0);
    // the engine never fabricates a thesis — that is the route's job
    expect(top?.thesis).toBeNull();
    expect(top?.thesisMode).toBe('none');
  });

  test('a thin area yields opportunities flagged not-enough-data', () => {
    // two deals only: one below the (2-point) median -> a candidate, but thin
    const store = new DealStore([
      deal({
        deal_id: 'T1',
        city: 'אורנית',
        neighborhood: 'הר',
        price_nis: 4_000_000,
        size_sqm: 100,
      }),
      deal({
        deal_id: 'T2',
        city: 'אורנית',
        neighborhood: 'הר',
        price_nis: 2_000_000,
        size_sqm: 100,
      }),
    ]);
    const r = screenFlips(store, {});
    expect(r.opportunities.length).toBeGreaterThan(0);
    for (const o of r.opportunities) expect(o.enoughData).toBe(false);
  });

  test('a deal priced above its area median is never a candidate', () => {
    const comps = Array.from({ length: 6 }, (_, i) =>
      deal({
        deal_id: `C-${i}`,
        city: 'חולון',
        neighborhood: 'מרכז',
        price_nis: 4_500_000,
        size_sqm: 90,
      }),
    );
    const pricey = deal({
      deal_id: 'PRICEY',
      city: 'חולון',
      neighborhood: 'מרכז',
      price_nis: 6_000_000,
      size_sqm: 90,
    });
    const r = screenFlips(new DealStore([...comps, pricey]), {});
    expect(r.opportunities.some((o) => o.deal.deal_id === 'PRICEY')).toBe(false);
  });
});
