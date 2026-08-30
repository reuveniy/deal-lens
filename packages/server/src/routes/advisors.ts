import { WorkbenchRequestSchema } from '@deallens/shared';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ScraperTracker } from '../antiscrape/tracker.ts';
import { computeWorkbench } from '../engine/advisors.ts';
import { localeOf, localizeDeal } from '../engine/localize.ts';
import type { StoreHolder } from '../engine/store.ts';

export interface AdvisorsDeps {
  holder: StoreHolder;
  tracker: ScraperTracker;
}

/** Mortgage-advisors endpoints: the batch client affordability workbench (#24). */
export function registerAdvisorsRoutes(app: FastifyInstance, deps: AdvisorsDeps): void {
  const { holder, tracker } = deps;

  const localeFrom = (request: FastifyRequest) =>
    localeOf((request.query as { locale?: string }).locale ?? request.headers['x-locale']);

  // Client affordability workbench (#24): compute the mortgage engine per client
  // in one call, so the advisor sees the whole roster at once.
  app.post('/api/advisors/workbench', async (request, reply) => {
    const userAgent = request.headers['user-agent'];
    tracker.track(
      ScraperTracker.clientId(request.ip, typeof userAgent === 'string' ? userAgent : undefined),
    );
    const parsed = WorkbenchRequestSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_input' });
    const store = holder.get();
    const locale = localeFrom(request);
    const result = computeWorkbench(store, parsed.data);
    return {
      ...result,
      clients: result.clients.map((c) => ({
        ...c,
        mortgage: {
          ...c.mortgage,
          sampleDeals: c.mortgage.sampleDeals.map((d) => localizeDeal(d, locale, store)),
        },
      })),
    };
  });
}
