import { RefinanceInputSchema, WorkbenchRequestSchema } from '@deallens/shared';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { ScraperTracker } from '../antiscrape/tracker.ts';
import { readSession } from '../auth/session.ts';
import { config } from '../config.ts';
import { computeWorkbench } from '../engine/advisors.ts';
import { localeOf, localizeDeal } from '../engine/localize.ts';
import { refinanceRadar } from '../engine/refinance.ts';
import type { StoreHolder } from '../engine/store.ts';
import { JsonState } from '../state/jsonState.ts';

export interface AdvisorsDeps {
  holder: StoreHolder;
  tracker: ScraperTracker;
}

// Per-advisor saved client roster (inputs only), keyed by the signed-in email.
// One advisor never sees another's clients — the key is their own session email.
const RostersSchema = z.record(z.string(), WorkbenchRequestSchema.shape.clients);

/** Mortgage-advisors endpoints: the batch client affordability workbench (#24). */
export function registerAdvisorsRoutes(app: FastifyInstance, deps: AdvisorsDeps): void {
  const { holder, tracker } = deps;
  const rosters = new JsonState(config.stateDir, 'advisor-clients', RostersSchema, {});

  const localeFrom = (request: FastifyRequest) =>
    localeOf((request.query as { locale?: string }).locale ?? request.headers['x-locale']);
  const requireUser = (request: FastifyRequest): string | null =>
    readSession(request)?.email ?? null;

  const localize = (
    result: ReturnType<typeof computeWorkbench>,
    locale: 'he' | 'en',
    store: ReturnType<StoreHolder['get']>,
  ) => ({
    ...result,
    clients: result.clients.map((c) => ({
      ...c,
      mortgage: {
        ...c.mortgage,
        sampleDeals: c.mortgage.sampleDeals.map((d) => localizeDeal(d, locale, store)),
      },
    })),
  });

  // Load this advisor's saved roster (requires login).
  app.get('/api/advisors/clients', async (request, reply) => {
    const email = requireUser(request);
    if (!email) return reply.code(401).send({ error: 'not_authenticated' });
    return { clients: rosters.load()[email] ?? [] };
  });

  // Client affordability workbench (#24): compute the mortgage engine per client
  // in one call AND persist the roster for this advisor. Requires login so
  // records are kept per-account and never shared between advisors.
  app.post('/api/advisors/workbench', async (request, reply) => {
    const email = requireUser(request);
    if (!email) return reply.code(401).send({ error: 'not_authenticated' });
    const userAgent = request.headers['user-agent'];
    tracker.track(
      ScraperTracker.clientId(request.ip, typeof userAgent === 'string' ? userAgent : undefined),
    );
    const parsed = WorkbenchRequestSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_input' });

    // Persist this advisor's roster (inputs only) before computing.
    const all = rosters.load();
    all[email] = parsed.data.clients;
    rosters.save(all);

    const store = holder.get();
    return localize(computeWorkbench(store, parsed.data), localeFrom(request), store);
  });

  // Refinancing radar (#27): deals whose Bank-of-Israel rate at purchase is now
  // > 2pp above today's rate — ranked by estimated saving. Deterministic; no login
  // needed (no personal data). Localizes each deal for the active locale.
  app.post('/api/advisors/refinance', async (request, reply) => {
    const userAgent = request.headers['user-agent'];
    tracker.track(
      ScraperTracker.clientId(request.ip, typeof userAgent === 'string' ? userAgent : undefined),
    );
    const parsed = RefinanceInputSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_input' });
    const store = holder.get();
    const locale = localeFrom(request);
    const result = refinanceRadar(store, parsed.data);
    return {
      ...result,
      opportunities: result.opportunities.map((o) => ({
        ...o,
        deal: localizeDeal(o.deal, locale, store),
      })),
    };
  });
}
