import {
  EquityRadarInputSchema,
  type EquityRadarResult,
  FlipScreenerInputSchema,
  type FlipScreenerResult,
} from '@deallens/shared';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ScraperTracker } from '../antiscrape/tracker.ts';
import { screenFlips } from '../engine/invest.ts';
import { screenEquity } from '../engine/investEquity.ts';
import { equityThesis, flipThesis } from '../engine/investThesis.ts';
import { localeOf, localizeDeal } from '../engine/localize.ts';
import type { StoreHolder } from '../engine/store.ts';

export interface InvestDeps {
  holder: StoreHolder;
  tracker: ScraperTracker;
}

/**
 * Yazamim (entrepreneur) endpoints. Phase-1 flagship: the flip screener (#21) —
 * a deterministic scan for undervalued deals with a TEMPLATED investment thesis
 * on well-sampled opportunities (no LLM, no tokens) that cites the numbers and
 * refuses when the area is thin.
 */
export function registerInvestRoutes(app: FastifyInstance, deps: InvestDeps): void {
  const { holder, tracker } = deps;
  // cache the fully-localized result per (input, store version, locale).
  const cache = new Map<string, FlipScreenerResult>();
  const equityCache = new Map<string, EquityRadarResult>();

  const localeFrom = (request: FastifyRequest) =>
    localeOf((request.query as { locale?: string }).locale ?? request.headers['x-locale']);

  app.post('/api/invest/screener', async (request, reply) => {
    trackClient(request, tracker);
    const parsed = FlipScreenerInputSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_input' });

    const store = holder.get();
    const locale = localeFrom(request);
    const cacheKey = `${store.builtAt} ${locale} ${JSON.stringify(parsed.data)}`;
    const cached = cache.get(cacheKey);
    if (cached) return cached;

    const result = screenFlips(store, parsed.data);

    // Templated thesis on well-sampled opportunities (deterministic — figures
    // come straight from the engine; thin areas refuse honestly). No tokens.
    for (const o of result.opportunities) {
      if (!o.enoughData) {
        o.thesisMode = 'insufficient';
        continue;
      }
      o.thesis = flipThesis(o, locale);
      o.thesisMode = 'template';
    }

    const localized: FlipScreenerResult = {
      ...result,
      opportunities: result.opportunities.map((o) => ({
        ...o,
        deal: localizeDeal(o.deal, locale, store),
        comps: o.comps.map((c) => localizeDeal(c, locale, store)),
      })),
    };
    // only cache once any thesis generation settled (don't pin a transient outage)
    if (cache.size > 500) cache.clear();
    cache.set(cacheKey, localized);
    return localized;
  });

  app.post('/api/invest/equity', async (request, reply) => {
    trackClient(request, tracker);
    const parsed = EquityRadarInputSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_input' });

    const store = holder.get();
    const locale = localeFrom(request);
    const cacheKey = `${store.builtAt} ${locale} ${JSON.stringify(parsed.data)}`;
    const cached = equityCache.get(cacheKey);
    if (cached) return cached;

    const result = screenEquity(store, parsed.data);

    // Templated thesis on well-sampled leads (deterministic — figures come
    // straight from the engine; thin areas refuse honestly). No tokens.
    for (const lead of result.leads) {
      if (!lead.enoughData) {
        lead.thesisMode = 'insufficient';
        continue;
      }
      lead.thesis = equityThesis(lead, locale);
      lead.thesisMode = 'template';
    }

    const localized: EquityRadarResult = {
      ...result,
      leads: result.leads.map((lead) => ({
        ...lead,
        asset: localizeDeal(lead.asset, locale, store),
        originalDeal: localizeDeal(lead.originalDeal, locale, store),
      })),
    };
    if (equityCache.size > 500) equityCache.clear();
    equityCache.set(cacheKey, localized);
    return localized;
  });
}

function trackClient(request: FastifyRequest, tracker: ScraperTracker): void {
  const userAgent = request.headers['user-agent'];
  tracker.track(
    ScraperTracker.clientId(request.ip, typeof userAgent === 'string' ? userAgent : undefined),
  );
}
