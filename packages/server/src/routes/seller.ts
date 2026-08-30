import {
  PricingInputSchema,
  type PricingResult,
  RenovationInputSchema,
  type RenovationResult,
  RetrospectiveInputSchema,
  type RetrospectiveResult,
  latinCity,
} from '@deallens/shared';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ScraperTracker } from '../antiscrape/tracker.ts';
import { type Locale, localeOf, localizeDeal } from '../engine/localize.ts';
import { computeRenovation, renovationEligibleCities } from '../engine/renovation.ts';
import { computeRetrospective } from '../engine/retrospective.ts';
import { computePricing, pricingContext } from '../engine/seller.ts';
import { renovationNarrative, retroNarrative } from '../engine/sellerNarrative.ts';
import type { DealStore, StoreHolder } from '../engine/store.ts';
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

  // Yearly retrospective (#9): per-year city stats + a deterministic templated
  // trend narrative (no LLM). Refuses when fewer than two well-sampled years.
  const retroCache = new Map<string, RetrospectiveResult>();
  app.post('/api/sell/retrospective', async (request, reply) => {
    trackClient(request, tracker);
    const parsed = RetrospectiveInputSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_input' });
    const store = holder.get();
    const locale = localeFrom(request);
    const cacheKey = `${store.builtAt} ${locale} ${JSON.stringify(parsed.data)}`;
    const cached = retroCache.get(cacheKey);
    if (cached) return cached;

    const result = computeRetrospective(store, parsed.data);
    const city = cityLabel(parsed.data.city, locale, store);
    const response: RetrospectiveResult = {
      ...result,
      city,
      narrative: retroNarrative(result, locale, city),
    };
    if (retroCache.size > 500) retroCache.clear();
    retroCache.set(cacheKey, response);
    return response;
  });

  // Renovation arbitrage (#13): renovated vs unrenovated ₪/sqm gap + a templated
  // interpretation (no LLM). Refuses when either cohort is thin.
  const renoCache = new Map<string, RenovationResult>();
  app.post('/api/sell/renovation', async (request, reply) => {
    trackClient(request, tracker);
    const parsed = RenovationInputSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_input' });
    const store = holder.get();
    const locale = localeFrom(request);
    const cacheKey = `${store.builtAt} ${locale} ${JSON.stringify(parsed.data)}`;
    const cached = renoCache.get(cacheKey);
    if (cached) return cached;

    const result = computeRenovation(store, parsed.data);
    const city = cityLabel(parsed.data.city, locale, store);
    const response: RenovationResult = {
      ...result,
      city,
      narrative: renovationNarrative(result, locale, city),
      sampleRenovated: result.sampleRenovated.map((d) => localizeDeal(d, locale, store)),
      sampleUnrenovated: result.sampleUnrenovated.map((d) => localizeDeal(d, locale, store)),
    };
    if (renoCache.size > 500) renoCache.clear();
    renoCache.set(cacheKey, response);
    return response;
  });

  // Cities with enough renovated + unrenovated data to compute an uplift.
  app.get('/api/sell/renovation-cities', async (request) => {
    const store = holder.get();
    const locale = localeFrom(request);
    const cities = renovationEligibleCities(store).map((he) => ({
      value: he,
      label: cityLabel(he, locale, store),
    }));
    return { cities };
  });
}

/** The city name shown to the user: Latin settlement name for the English UI. */
function cityLabel(city: string, locale: Locale, store: DealStore): string {
  return locale === 'en' ? (latinCity(city, store.cityEn) ?? city) : city;
}

function trackClient(request: FastifyRequest, tracker: ScraperTracker): void {
  const userAgent = request.headers['user-agent'];
  const clientId = ScraperTracker.clientId(
    request.ip,
    typeof userAgent === 'string' ? userAgent : undefined,
  );
  tracker.track(clientId);
}
