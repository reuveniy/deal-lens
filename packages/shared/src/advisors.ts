import { z } from 'zod';
import { BUYER_TYPES, MortgageResultSchema } from './buyer.ts';

// ---- Client affordability workbench (#24) ------------------------------------
//
// The mortgage-advisors flagship: an advisor holds several clients at once and
// runs the deterministic mortgage engine (reused from the buyer vertical) over
// each. One client row = the same inputs the single-buyer /api/mortgage takes,
// plus an id + label so the advisor can track who is who.

export const WorkbenchClientInputSchema = z.object({
  /** client-local id (assigned by the UI; groups the result back to its card) */
  id: z.string().min(1).max(64),
  /** advisor's label for the client (name / nickname) */
  label: z.string().min(1).max(80),
  netMonthlyIncome: z.number().int().min(0).max(1_000_000),
  cashOnHand: z.number().int().min(0).max(1_000_000_000),
  buyerType: z.enum(BUYER_TYPES),
  city: z.string().min(1).max(60).optional(),
  annualRatePct: z.number().min(0.1).max(20).default(5),
  termYears: z.number().int().min(5).max(30).default(25),
});
export type WorkbenchClientInput = z.infer<typeof WorkbenchClientInputSchema>;

export const WorkbenchRequestSchema = z.object({
  clients: z.array(WorkbenchClientInputSchema).min(1).max(50),
});
export type WorkbenchRequest = z.infer<typeof WorkbenchRequestSchema>;

export const WorkbenchClientResultSchema = z.object({
  id: z.string(),
  label: z.string(),
  buyerType: z.enum(BUYER_TYPES),
  city: z.string().nullable(),
  /** the deterministic mortgage computation for this client (reused engine) */
  mortgage: MortgageResultSchema,
  /** matchingDeals >= MIN_SAMPLE — otherwise "not enough data" is shown */
  enoughData: z.boolean(),
});
export type WorkbenchClientResult = z.infer<typeof WorkbenchClientResultSchema>;

export const WorkbenchResultSchema = z.object({
  clients: z.array(WorkbenchClientResultSchema),
  /** number of clients in the roster */
  clientCount: z.number().int().nonnegative(),
  /** sum of every client's affordable budget (advisor's book-of-business view) */
  totalBudget: z.number().nonnegative(),
});
export type WorkbenchResult = z.infer<typeof WorkbenchResultSchema>;
