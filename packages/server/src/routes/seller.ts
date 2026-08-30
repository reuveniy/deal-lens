import { PricingInputSchema, type PricingResult } from '@deallens/shared';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ScraperTracker } from '../antiscrape/tracker.ts';
import { localeOf, localizeDeal } from '../engine/localize.ts';
import { computePricing, pricingContext } from '../engine/seller.ts';
import type { StoreHolder } from '../engine/store.ts';
import type { LlmSpine } from '../llm/provider.ts';

export interface SellerDeps {
  holder: StoreHolder;
  spine: LlmSpine;
  tracker: ScraperTracker;
}

/** Seller endpoints: the pricing-memo AVM (#8). */
export function registerSellerRoutes(app: FastifyInstance, deps: SellerDeps): void {
  const { holder, spine, tracker } = deps;
  const localeFrom = (request: FastifyRequest) =>
    localeOf((request.query as { locale?: string }).locale ?? request.headers['x-locale']);

  // Cache the (input, store version, locale) memo so identical inputs don't
  // regenerate the model output — same pattern as the negotiation brief.
  const memoCache = new Map<string, PricingResult>();

  // Pricing memo (#8): attributes -> AVM estimate + confidence band -> a
  // justification memo sized to the band width. Estimate is always computed
  // deterministically; the memo is additive and degrades to null.
  app.post('/api/sell/pricing', async (request, reply) => {
    trackClient(request, tracker);
    const parsed = PricingInputSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_input' });
    const store = holder.get();
    const locale = localeFrom(request);

    const cacheKey = `${store.builtAt} ${locale} ${JSON.stringify(parsed.data)}`;
    const cached = memoCache.get(cacheKey);
    if (cached) return cached;

    const result = computePricing(store, parsed.data);

    let memo: string | null = null;
    let mode = result.mode;
    if (result.enoughData && spine.available()) {
      memo = await spine.generatePricingMemo(pricingContext(parsed.data, result), locale);
      if (memo !== null) mode = 'llm';
    }

    const response: PricingResult = {
      ...result,
      memo,
      mode,
      compSample: result.compSample.map((d) => localizeDeal(d, locale, store)),
    };
    // Cache only settled outcomes (never pin a transient model failure).
    if (!result.enoughData || memo !== null) {
      if (memoCache.size > 500) memoCache.clear();
      memoCache.set(cacheKey, response);
    }
    return response;
  });
}

function trackClient(request: FastifyRequest, tracker: ScraperTracker): void {
  const userAgent = request.headers['user-agent'];
  const clientId = ScraperTracker.clientId(
    request.ip,
    typeof userAgent === 'string' ? userAgent : undefined,
  );
  tracker.track(clientId);
}
