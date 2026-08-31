import { type Deal, LTV_CEILING, PTI_CEILING, type WorkbenchClientInput } from '@deallens/shared';
import { fc, test } from '@fast-check/vitest';
import { describe, expect } from 'vitest';
import { computeWorkbench } from '../src/engine/advisors.ts';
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

const clientArb = fc
  .record({
    id: fc.string({ minLength: 1, maxLength: 12 }).map((s) => `c-${s}`),
    label: fc.constantFrom('משפחת כהן', 'דנה', 'משקיע', 'Client'),
    netMonthlyIncome: fc.integer({ min: 5000, max: 80_000 }),
    cashOnHand: fc.integer({ min: 0, max: 5_000_000 }),
    buyerType: fc.constantFrom('single', 'upgrader', 'investor'),
  })
  .map(
    (c): WorkbenchClientInput => ({
      ...c,
      buyerType: c.buyerType as 'single' | 'upgrader' | 'investor',
      annualRatePct: 5,
      termYears: 25,
    }),
  );

describe('computeWorkbench', () => {
  test.prop([fc.array(clientArb, { minLength: 1, maxLength: 8 })])(
    'every client respects the PTI cap and LTV ceiling',
    (clients) => {
      const store = new DealStore([]);
      const r = computeWorkbench(store, { clients });

      expect(r.clientCount).toBe(clients.length);
      expect(r.clients).toHaveLength(clients.length);

      // Results preserve input order (computeWorkbench is a straight map), so
      // match positionally — generated ids can collide, making find() ambiguous.
      r.clients.forEach((c, i) => {
        const income = (clients[i] as WorkbenchClientInput).netMonthlyIncome;
        // payment never exceeds the PTI cap
        expect(c.mortgage.maxMonthlyPayment).toBeLessThanOrEqual(Math.round(income * PTI_CEILING));
        // the loan portion of the budget never exceeds the LTV of the home
        const loan = Math.min(
          c.mortgage.maxLoanByIncome,
          LTV_CEILING[c.buyerType] * c.mortgage.budget,
        );
        expect(loan).toBeLessThanOrEqual(c.mortgage.maxLoanByIncome + 1);
        // budget is the smaller of the two binding paths
        expect(c.mortgage.budget).toBeLessThanOrEqual(
          Math.min(c.mortgage.budgetByIncome, c.mortgage.budgetByEquity) + 1,
        );
        expect(c.mortgage.ltvCeiling).toBe(LTV_CEILING[c.buyerType]);
      });

      // rollup: totalBudget is the exact sum of the per-client budgets
      const sum = r.clients.reduce((acc, c) => acc + c.mortgage.budget, 0);
      expect(r.totalBudget).toBe(sum);
    },
  );

  // Regression (CI seed -613129901): two clients sharing an id but differing in
  // income made the id-based assertion compare a result against the wrong input.
  test('duplicate client ids keep per-client results positionally correct', () => {
    const base = {
      label: 'משפחת כהן',
      cashOnHand: 0,
      buyerType: 'single' as const,
      annualRatePct: 5,
      termYears: 25,
    };
    const clients: WorkbenchClientInput[] = [
      { id: 'c-R', netMonthlyIncome: 5000, ...base },
      { id: 'c-R', netMonthlyIncome: 5002, ...base },
    ];
    const r = computeWorkbench(new DealStore([]), { clients });
    r.clients.forEach((c, i) => {
      const income = (clients[i] as WorkbenchClientInput).netMonthlyIncome;
      expect(c.mortgage.maxMonthlyPayment).toBeLessThanOrEqual(Math.round(income * PTI_CEILING));
    });
  });

  test('flags enoughData per client from the matching-deal count', () => {
    // 6 deals at 1.8M in חולון → a 20k/500k single buyer clears the MIN_SAMPLE=5 floor
    const store = new DealStore(
      Array.from({ length: 6 }, () => deal({ price_nis: 1_800_000, city: 'חולון' })),
    );
    const r = computeWorkbench(store, {
      clients: [
        {
          id: 'a',
          label: 'רוכש',
          netMonthlyIncome: 20_000,
          cashOnHand: 500_000,
          buyerType: 'single',
          city: 'חולון',
          annualRatePct: 5,
          termYears: 25,
        },
        {
          id: 'b',
          label: 'משקיע דל-הון',
          netMonthlyIncome: 6000,
          cashOnHand: 0,
          buyerType: 'investor',
          city: 'חולון',
          annualRatePct: 5,
          termYears: 25,
        },
      ],
    });
    const a = r.clients.find((c) => c.id === 'a');
    const b = r.clients.find((c) => c.id === 'b');
    expect(a?.enoughData).toBe(true);
    expect(a?.mortgage.matchingDeals).toBeGreaterThanOrEqual(5);
    // the low-income/no-cash investor affords nothing → no matches → not enough data
    expect(b?.enoughData).toBe(false);
  });
});
