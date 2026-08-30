import { FlipScreenerInputSchema, type FlipScreenerResult } from '@deallens/shared';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ScraperTracker } from '../antiscrape/tracker.ts';
import { screenFlips } from '../engine/invest.ts';
import { localeOf, localizeDeal } from '../engine/localize.ts';
import type { StoreHolder } from '../engine/store.ts';
import type { LlmSpine } from '../llm/provider.ts';

export interface InvestDeps {
  holder: StoreHolder;
  spine: LlmSpine;
  tracker: ScraperTracker;
}

/** How many top opportunities get an LLM thesis (budget guard — spec §6). */
const THESIS_LIMIT = 3;

/**
 * Yazamim (entrepreneur) endpoints. Phase-1 flagship: the flip screener (#21) —
 * a deterministic scan for undervalued deals with an LLM investment thesis on
 * the top opportunities that cites the numbers and refuses when the area is thin.
 */
export function registerInvestRoutes(app: FastifyInstance, deps: InvestDeps): void {
  const { holder, spine, tracker } = deps;
  // cache the fully-localized result per (input, store version, locale) so
  // identical screens don't re-spend on the model (up to THESIS_LIMIT calls each).
  const cache = new Map<string, FlipScreenerResult>();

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

    // LLM investment thesis on the top opportunities (canonical Hebrew numbers /
    // deal_ids — the figures are locale-independent, only the prose language
    // follows the locale). Thin areas refuse; a degraded model leaves numbers only.
    let generated = 0;
    for (const o of result.opportunities) {
      if (generated >= THESIS_LIMIT) break;
      if (!o.enoughData) {
        o.thesisMode = 'insufficient';
        continue;
      }
      if (!spine.available()) {
        o.thesisMode = 'none';
        continue;
      }
      const context = {
        deal_id: o.deal.deal_id,
        city: o.deal.city,
        neighborhood: o.deal.neighborhood,
        rooms: o.deal.rooms,
        size_sqm: o.deal.size_sqm,
        purchasePrice: o.deal.price_nis,
        dealPpsqm: o.dealPpsqm,
        areaMedianPpsqm: o.areaMedianPpsqm,
        targetPpsqm: o.targetPpsqm,
        discountPct: o.discountPct,
        estResaleValue: o.estResaleValue,
        renovationCost: o.renovationCost,
        transactionCosts: o.transactionCosts,
        estProfit: o.estProfit,
        roiPct: o.roiPct,
        comps: o.comps.map((c) => ({
          deal_id: c.deal_id,
          neighborhood: c.neighborhood,
          rooms: c.rooms,
          size_sqm: c.size_sqm,
          price_nis: c.price_nis,
          deal_date: c.deal_date,
        })),
      };
      const thesis = await spine.generateThesis(context, locale);
      o.thesis = thesis;
      o.thesisMode = thesis ? 'llm' : 'none';
      generated++;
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
}

function trackClient(request: FastifyRequest, tracker: ScraperTracker): void {
  const userAgent = request.headers['user-agent'];
  tracker.track(
    ScraperTracker.clientId(request.ip, typeof userAgent === 'string' ? userAgent : undefined),
  );
}
