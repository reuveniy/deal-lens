import {
  MIN_SAMPLE,
  type WorkbenchClientResult,
  type WorkbenchRequest,
  type WorkbenchResult,
} from '@deallens/shared';
import { computeMortgage } from './buyer.ts';
import type { DealStore } from './store.ts';

/**
 * Client affordability workbench (#24): run the deterministic mortgage engine
 * (reused verbatim from the buyer vertical) once per client and collect the
 * per-client results plus a book-of-business rollup. No LLM — the numbers are
 * pure engine output; "not enough data" (n<MIN_SAMPLE matching deals) is a
 * first-class, visible per-client state.
 */
export function computeWorkbench(store: DealStore, request: WorkbenchRequest): WorkbenchResult {
  const clients: WorkbenchClientResult[] = request.clients.map((c) => {
    const mortgage = computeMortgage(store, {
      netMonthlyIncome: c.netMonthlyIncome,
      cashOnHand: c.cashOnHand,
      buyerType: c.buyerType,
      ...(c.city ? { city: c.city } : {}),
      annualRatePct: c.annualRatePct,
      termYears: c.termYears,
    });
    return {
      id: c.id,
      label: c.label,
      buyerType: c.buyerType,
      city: c.city ?? null,
      mortgage,
      enoughData: mortgage.matchingDeals >= MIN_SAMPLE,
    };
  });

  const totalBudget = clients.reduce((sum, c) => sum + c.mortgage.budget, 0);
  return { clients, clientCount: clients.length, totalBudget };
}
