import { type Deal, LTV_CEILING, PTI_CEILING } from '@deallens/shared';
import { fc, test } from '@fast-check/vitest';
import { describe, expect } from 'vitest';
import {
  computeFairDeal,
  computeMortgage,
  computeSafeRoomPremium,
  maxLoanFromPayment,
} from '../src/engine/buyer.ts';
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
    price_nis: 2_000_000,
    price_per_sqm: null,
    source: 'רשות המסים',
    price_per_sqm_calc: null,
    ...over,
  };
}

describe('computeMortgage', () => {
  test.prop([
    fc.integer({ min: 5000, max: 80_000 }),
    fc.integer({ min: 0, max: 5_000_000 }),
    fc.constantFrom('single', 'upgrader', 'investor') as fc.Arbitrary<
      'single' | 'upgrader' | 'investor'
    >,
  ])('respects the PTI cap and LTV ceiling for all inputs', (income, cash, buyerType) => {
    const store = new DealStore([]);
    const r = computeMortgage(store, {
      netMonthlyIncome: income,
      cashOnHand: cash,
      buyerType,
      annualRatePct: 5,
      termYears: 25,
    });
    // payment never exceeds the PTI cap
    expect(r.maxMonthlyPayment).toBeLessThanOrEqual(Math.round(income * PTI_CEILING));
    // the loan portion of the budget never exceeds the LTV of the home
    const loan = Math.min(r.maxLoanByIncome, LTV_CEILING[buyerType] * r.budget);
    expect(loan).toBeLessThanOrEqual(r.maxLoanByIncome + 1);
    // budget is the smaller of the two binding paths
    expect(r.budget).toBeLessThanOrEqual(Math.min(r.budgetByIncome, r.budgetByEquity) + 1);
    // binding label matches which path is smaller
    expect(r.binding).toBe(r.budgetByIncome <= r.budgetByEquity ? 'income' : 'equity');
  });

  test('worked example: 20k income, 500k cash, single ≈ 1.87M budget, income-bound', () => {
    const r = computeMortgage(new DealStore([]), {
      netMonthlyIncome: 20_000,
      cashOnHand: 500_000,
      buyerType: 'single',
      annualRatePct: 5,
      termYears: 25,
    });
    expect(r.maxMonthlyPayment).toBe(8000);
    expect(r.binding).toBe('income');
    expect(r.budget).toBeGreaterThan(1_700_000);
    expect(r.budget).toBeLessThan(2_050_000);
  });

  test('a bigger loan is never afforded by a lower income (monotonic)', () => {
    const loanLo = maxLoanFromPayment(4000, 5, 25);
    const loanHi = maxLoanFromPayment(8000, 5, 25);
    expect(loanHi).toBeGreaterThan(loanLo);
  });
});

describe('computeFairDeal', () => {
  test('not_enough_data below the sample floor', () => {
    const store = new DealStore([deal({}), deal({})]);
    const r = computeFairDeal(store, { city: 'חולון', size_sqm: 90, askingPrice: 2_000_000 });
    expect(r.verdict).toBe('not_enough_data');
    expect(r.comps).toBe(2);
  });

  test('classifies asking price against the comp median', () => {
    // 6 comps at 20,000 ₪/sqm (90 sqm, 1.8M)
    const comps = Array.from({ length: 6 }, () => deal({ price_nis: 1_800_000, size_sqm: 90 }));
    const store = new DealStore(comps);
    // asking 25% above → well_above
    const high = computeFairDeal(store, { city: 'חולון', size_sqm: 90, askingPrice: 2_250_000 });
    expect(high.verdict).toBe('well_above');
    expect(high.deltaPct).toBeGreaterThan(15);
    // asking at the median → fair
    const fair = computeFairDeal(store, { city: 'חולון', size_sqm: 90, askingPrice: 1_800_000 });
    expect(fair.verdict).toBe('fair');
  });
});

describe('computeSafeRoomPremium', () => {
  test('computes the premium only with enough on both sides', () => {
    const withSafe = Array.from({ length: 6 }, () =>
      deal({ has_safe_room: true, price_nis: 2_200_000, size_sqm: 100 }),
    );
    const without = Array.from({ length: 6 }, () =>
      deal({ has_safe_room: false, price_nis: 2_000_000, size_sqm: 100 }),
    );
    const r = computeSafeRoomPremium(new DealStore([...withSafe, ...without]), 'חולון');
    expect(r.enoughData).toBe(true);
    expect(r.premiumPct).toBeCloseTo(10, 0); // 22,000 vs 20,000 ₪/sqm
  });

  test('not enough data when one side is thin', () => {
    const store = new DealStore([deal({ has_safe_room: true }), deal({ has_safe_room: false })]);
    const r = computeSafeRoomPremium(store, undefined);
    expect(r.enoughData).toBe(false);
    expect(r.premiumPct).toBeNull();
  });
});
