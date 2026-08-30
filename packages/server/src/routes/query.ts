import type {
  AskResponse,
  ComparisonResult,
  DealDuelResult,
  NegotiationResult,
  RequirementResult,
  School,
  TutorAnswer,
} from '@deallens/shared';
import {
  ComparisonInputSchema,
  DealDuelInputSchema,
  FairDealInputSchema,
  MortgageInputSchema,
  QuerySpecSchema,
  RealityInputSchema,
  latinCity,
  nearestByStage,
} from '@deallens/shared';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { poisonResult } from '../antiscrape/poison.ts';
import { ScraperTracker } from '../antiscrape/tracker.ts';
import {
  buildTutorQuestion,
  computeComparison,
  computeFairDeal,
  computeMortgage,
  computeReality,
  computeRequirementTradeoffs,
  computeSafeRoomPremium,
  safeRoomEligibleCities,
} from '../engine/buyer.ts';
import { clientIp, geolocate } from '../engine/geo.ts';
import { localeOf, localizeDeal, localizeResult } from '../engine/localize.ts';
import { buildOnePager } from '../engine/onepager.ts';
import { executeQuery } from '../engine/query.ts';
import type { StoreHolder } from '../engine/store.ts';
import { AskCache } from '../llm/askCache.ts';
import { fallbackCompile } from '../llm/fallback.ts';
import type { LlmSpine } from '../llm/provider.ts';
import { scraperPoisoned } from '../metrics/index.ts';

export interface QueryDeps {
  holder: StoreHolder;
  spine: LlmSpine;
  tracker: ScraperTracker;
}

const KNOWN_PROPERTY_TYPES = ['דירה', 'דירת גן', 'דירת גג', 'דופלקס', 'פנטהאוז', 'בית פרטי'];
const KNOWN_CONDITIONS = ['חדש מקבלן', 'משופץ', 'שמור', 'במצב טוב', 'דורש שיפוץ'];

/** Public buyer endpoints: deterministic /api/query and the LLM spine /api/ask. */
export function registerQueryRoutes(app: FastifyInstance, deps: QueryDeps): void {
  const { holder, spine, tracker } = deps;
  const askCache = new AskCache();

  const guard = (request: FastifyRequest): string => {
    return trackClient(request, tracker);
  };
  const localeFrom = (request: FastifyRequest) =>
    localeOf((request.query as { locale?: string }).locale ?? request.headers['x-locale']);

  app.post('/api/query', async (request, reply) => {
    const clientId = guard(request);
    const parsed = QuerySpecSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_spec' });
    const store = holder.get();
    let result = executeQuery(store, parsed.data);
    if (tracker.isFlagged(clientId)) {
      result = poisonResult(result, clientId);
      tracker.recordPoisoned(clientId);
      scraperPoisoned.inc();
    }
    return localizeResult(result, localeFrom(request), store);
  });

  app.post('/api/ask', async (request, reply) => {
    const clientId = guard(request);
    const body = request.body as { question?: string };
    const question = (body?.question ?? '').trim();
    if (!question || question.length > 500)
      return reply.code(400).send({ error: 'invalid_question' });

    const store = holder.get();
    const flagged = tracker.isFlagged(clientId);

    const locale = localeFrom(request);
    // Cache hit: identical question over the same dataset and locale, non-scraper
    // — skip the LLM entirely. Flagged clients bypass the cache (poison per request).
    if (!flagged) {
      const cached = askCache.get(question, store.builtAt, locale);
      if (cached) return cached;
    }

    const context = {
      cities: store.cities,
      propertyTypes: KNOWN_PROPERTY_TYPES,
      conditions: KNOWN_CONDITIONS,
    };

    let mode: AskResponse['mode'] = 'fallback';
    let spec = null;
    if (spine.available()) {
      spec = await spine.compile(question, context);
      if (spec !== null) mode = 'llm';
    }
    if (spec === null) spec = fallbackCompile(question, store.cities);

    let result = executeQuery(store, spec);
    if (flagged) {
      result = poisonResult(result, clientId);
      tracker.recordPoisoned(clientId);
      scraperPoisoned.inc();
    }

    // narration runs on the (possibly poisoned) result — a flagged scraper gets
    // internally consistent fake numbers, never a tell
    const narration = mode === 'llm' ? await spine.narrate(question, result, locale) : null;

    const response: AskResponse = {
      result: localizeResult(result, locale, store),
      narration,
      mode,
      citedDealIds: result.deals.slice(0, 5).map((d) => d.deal_id),
    };
    // cache the fully-localized answer per (question, store, locale)
    if (!flagged) askCache.set(question, store.builtAt, locale, response);
    return response;
  });

  // Nearby deals seeded from the client IP's city (buyer landing).
  app.get('/api/nearby', async (request) => {
    guard(request);
    const store = holder.get();
    const fallbackCity = store.cities[0] ?? '';
    const geo = await geolocate(clientIp(request), store, fallbackCity);
    const locale = localeFrom(request);
    const result = executeQuery(store, geo.city ? { city: geo.city, months_back: 12 } : {});
    return {
      city: geo.city ? (localizeResult(result, locale, store).spec.city ?? geo.city) : null,
      detectedCity: geo.detectedCity,
      detectedCountry: geo.detectedCountry,
      result: localizeResult(result, locale, store),
    };
  });

  // Neighborhood one-pager for a city (pre-generatable market brief). Accepts
  // either the Hebrew city or its Latin name (the English UI links by the
  // localized name), resolving to the canonical Hebrew city before lookup.
  app.get('/api/onepager/:city', async (request, reply) => {
    guard(request);
    const store = holder.get();
    const raw = decodeURIComponent((request.params as { city: string }).city);
    let city = raw;
    if (!store.byCity.has(city)) {
      for (const [he, en] of store.cityEn) {
        if (en === raw) {
          city = he;
          break;
        }
      }
    }
    const onePager = buildOnePager(store, city, localeFrom(request));
    if (!onePager) return reply.code(404).send({ error: 'unknown_city' });
    return onePager;
  });

  // Mortgage advisor (§5): income + cash -> affordable budget + matching deals.
  app.post('/api/mortgage', async (request, reply) => {
    guard(request);
    const parsed = MortgageInputSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_input' });
    const store = holder.get();
    const locale = localeFrom(request);
    const result = computeMortgage(store, parsed.data);
    return {
      ...result,
      sampleDeals: result.sampleDeals.map((d) => localizeDeal(d, locale, store)),
    };
  });

  // Fair-deal score (#11): asking price vs comparable closed deals.
  app.post('/api/fairdeal', async (request, reply) => {
    guard(request);
    const parsed = FairDealInputSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_input' });
    const store = holder.get();
    const locale = localeFrom(request);
    const result = computeFairDeal(store, parsed.data);
    return { ...result, compSample: result.compSample.map((d) => localizeDeal(d, locale, store)) };
  });

  // Market tutor (#19): a data-grounded quiz question.
  app.get('/api/tutor/question', async (request) => {
    guard(request);
    const q = buildTutorQuestion(holder.get());
    if (!q) return { question: null };
    const locale = localeFrom(request);
    const store = holder.get();
    const cityLabel = locale === 'en' ? (latinCity(q.city, store.cityEn) ?? q.city) : q.city;
    return {
      question: {
        ...q,
        city: cityLabel,
        prompt:
          locale === 'en'
            ? `What is the median ₪/sqm for a ${q.rooms}-room apartment in ${cityLabel}?`
            : q.prompt,
      },
    };
  });

  app.post('/api/tutor/grade', async (request, reply) => {
    guard(request);
    const body = request.body as { guess?: number; actual?: number };
    const guess = Number(body?.guess);
    const actual = Number(body?.actual);
    if (!Number.isFinite(guess) || !Number.isFinite(actual) || actual <= 0)
      return reply.code(400).send({ error: 'invalid_input' });
    const errorPct = Math.round((Math.abs(guess - actual) / actual) * 1000) / 10;
    const verdict: TutorAnswer['verdict'] =
      errorPct <= 5 ? 'spot_on' : errorPct <= 20 ? 'close' : 'off';
    const response: TutorAnswer = { guess, actual, errorPct, verdict };
    return response;
  });

  // Nearest schools for a deal (#buyers): resolve the deal's street to lon/lat
  // via the geocode cache, then the closest daycare / elementary / middle / high.
  app.get('/api/deal/:id/schools', async (request, reply) => {
    guard(request);
    const store = holder.get();
    const id = decodeURIComponent((request.params as { id: string }).id);
    const deal = store.deals.find((d) => d.deal_id === id);
    if (!deal) return reply.code(404).send({ error: 'unknown_deal' });

    // Geocode key matches the pipeline: the raw source row's city|street.
    const rawRow = store.rawById.get(id) as { city?: string; street?: string } | undefined;
    const city = (rawRow?.city ?? deal.city ?? '').trim();
    const street = (rawRow?.street ?? deal.street ?? '').trim();
    const coords = store.geocode.get(`${city}|${street}`);
    if (!coords) {
      return { located: false, city: deal.city, street: deal.street, nearest: null };
    }
    const nearest = nearestByStage(coords.lat, coords.lon, store.schools as School[]);
    return { located: true, city: deal.city, street: deal.street, nearest };
  });

  // Requirement translator (#3): a free wishlist -> QuerySpec -> trade-off
  // analysis. Unlike ask-the-deals (a market Q&A), this compiles the buyer's
  // OWN criteria and reports which requirement is binding — how many more deals
  // each one would unlock if dropped — so it never dead-ends on "no matches".
  app.post('/api/requirements', async (request, reply) => {
    guard(request);
    const body = request.body as { text?: string };
    const text = (body?.text ?? '').trim();
    if (!text || text.length > 800) return reply.code(400).send({ error: 'invalid_input' });
    const store = holder.get();
    const locale = localeFrom(request);
    const ctx = {
      cities: store.cities,
      propertyTypes: KNOWN_PROPERTY_TYPES,
      conditions: KNOWN_CONDITIONS,
    };
    const compiled = spine.available() ? await spine.compile(text, ctx) : null;
    const effective = compiled ?? fallbackCompile(text, store.cities);
    const result = executeQuery(store, effective);
    const { baseMatches, tradeoffs } = computeRequirementTradeoffs(store, effective);

    let explanation: string | null = null;
    if (spine.available()) {
      const binding = tradeoffs.filter((tr) => tr.unlocked > 0).slice(0, 3);
      const q =
        locale === 'en'
          ? `A buyer's wishlist compiled to these criteria: ${JSON.stringify(effective)}. ${baseMatches} closed deals match all of them. Dropping a single requirement would unlock: ${JSON.stringify(binding)}. In 2-3 sentences, tell the buyer which requirement is the most expensive/binding and what a sensible compromise is.`
          : `רשימת הדרישות של קונה תורגמה לקריטריונים: ${JSON.stringify(effective)}. ${baseMatches} עסקאות סגורות עונות על כולם. ויתור על דרישה בודדת יפתח: ${JSON.stringify(binding)}. ב-2-3 משפטים, ציינו איזו דרישה היא היקרה/המגבילה ביותר ומהי פשרה סבירה.`;
      explanation = await spine.narrate(q, result, locale);
    }
    const response: RequirementResult = {
      spec: effective,
      result: localizeResult(result, locale, store),
      baseMatches,
      tradeoffs,
      explanation,
    };
    return response;
  });

  // Comparison duel (#16): two areas side by side + an LLM verdict.
  app.post('/api/compare', async (request, reply) => {
    guard(request);
    const parsed = ComparisonInputSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_input' });
    const store = holder.get();
    const locale = localeFrom(request);
    const { a, b } = computeComparison(store, parsed.data);
    let verdict: string | null = null;
    if (a.enoughData && b.enoughData && spine.available()) {
      verdict = await spine.generateBrief(
        {
          question:
            'Compare these two areas for a buyer. Which is cheaper per sqm and by how much?',
          areaA: a,
          areaB: b,
        },
        locale,
      );
    }
    const response: ComparisonResult = { a, b, verdict };
    return response;
  });

  // Deal-vs-deal duel: two specific listings, each fair-deal-scored, with an
  // engine "better value" pick and a grounded LLM verdict.
  app.post('/api/duel', async (request, reply) => {
    guard(request);
    const parsed = DealDuelInputSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_input' });
    const store = holder.get();
    const locale = localeFrom(request);
    const a = computeFairDeal(store, parsed.data.a);
    const b = computeFairDeal(store, parsed.data.b);

    // Better value = lower asking ₪/sqm relative to its own area's comp median.
    const ratio = (r: typeof a) =>
      r.compMedianPpsqm && r.compMedianPpsqm > 0 ? r.askingPpsqm / r.compMedianPpsqm : Number.NaN;
    const ra = ratio(a);
    const rb = ratio(b);
    let betterValue: 'a' | 'b' | 'tie' = 'tie';
    if (Number.isFinite(ra) && Number.isFinite(rb)) {
      betterValue = Math.abs(ra - rb) < 0.01 ? 'tie' : ra < rb ? 'a' : 'b';
    }

    let verdict: string | null = null;
    if (spine.available() && a.compMedianPpsqm !== null && b.compMedianPpsqm !== null) {
      verdict = await spine.generateBrief(
        {
          question:
            "A buyer is choosing between two specific apartments (A and B). Using each one's asking ₪/sqm vs its own area comp median, say which is the better value and why, in 2-3 sentences.",
          dealA: { input: parsed.data.a, ...a, compSample: undefined },
          dealB: { input: parsed.data.b, ...b, compSample: undefined },
          enginePick: betterValue,
        },
        locale,
      );
    }

    const response: DealDuelResult = {
      a: { ...a, compSample: a.compSample.map((d) => localizeDeal(d, locale, store)) },
      b: { ...b, compSample: b.compSample.map((d) => localizeDeal(d, locale, store)) },
      betterValue,
      verdict,
    };
    return response;
  });

  // Reality check (#7): what a budget actually buys.
  app.post('/api/reality', async (request, reply) => {
    guard(request);
    const parsed = RealityInputSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_input' });
    return computeReality(holder.get(), parsed.data);
  });

  // Localized city list (buyer selectors).
  app.get('/api/cities', async (request) => {
    const store = holder.get();
    const locale = localeFrom(request);
    const cities = store.cities.map((he) => ({
      value: he,
      label: locale === 'en' ? (latinCity(he, store.cityEn) ?? he) : he,
    }));
    return { cities };
  });

  // Negotiation brief (#4): fair-deal comparison + an LLM-written cited script.
  // Cached by (input, store version, locale) so identical inputs don't
  // regenerate the model output.
  const negotiationCache = new Map<string, NegotiationResult>();
  app.post('/api/negotiation', async (request, reply) => {
    guard(request);
    const parsed = FairDealInputSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_input' });
    const store = holder.get();
    const locale = localeFrom(request);
    const cacheKey = `${store.builtAt} ${locale} ${JSON.stringify(parsed.data)}`;
    const cached = negotiationCache.get(cacheKey);
    if (cached) return cached;
    const fairDeal = computeFairDeal(store, parsed.data);
    const enough = fairDeal.verdict !== 'not_enough_data';

    let brief: string | null = null;
    if (enough && spine.available()) {
      const fairValue =
        fairDeal.compMedianPpsqm !== null
          ? Math.round(fairDeal.compMedianPpsqm * parsed.data.size_sqm)
          : null;
      const context = {
        input: parsed.data,
        askingPrice: parsed.data.askingPrice,
        verdict: fairDeal.verdict,
        askingPpsqm: fairDeal.askingPpsqm,
        compMedianPpsqm: fairDeal.compMedianPpsqm,
        deltaPct: fairDeal.deltaPct,
        fairValue,
        suggestedOfferLow: fairValue !== null ? Math.round(fairValue * 0.97) : null,
        suggestedOfferHigh: fairValue,
        comps: fairDeal.comps,
        compDeals: fairDeal.compSample.slice(0, 6).map((d) => ({
          deal_id: d.deal_id,
          neighborhood: d.neighborhood,
          rooms: d.rooms,
          size_sqm: d.size_sqm,
          price_nis: d.price_nis,
          deal_date: d.deal_date,
        })),
      };
      brief = await spine.generateBrief(context, locale);
    }

    const response: NegotiationResult = {
      fairDeal: {
        ...fairDeal,
        compSample: fairDeal.compSample.map((d) => localizeDeal(d, locale, store)),
      },
      brief,
      mode: enough ? 'llm' : 'insufficient',
    };
    // cache only when a brief was actually produced (don't pin transient failures)
    if (!enough || brief !== null) {
      if (negotiationCache.size > 500) negotiationCache.clear();
      negotiationCache.set(cacheKey, response);
    }
    return response;
  });

  // Cities eligible for a safe-room premium (enough data on both sides).
  app.get('/api/safe-room-cities', async (request) => {
    const store = holder.get();
    const locale = localeFrom(request);
    const cities = safeRoomEligibleCities(store).map((he) => ({
      value: he,
      label: locale === 'en' ? (latinCity(he, store.cityEn) ?? he) : he,
    }));
    return { cities };
  });

  // Safe-room (ממ"ד) premium explorer (#14).
  app.get('/api/safe-room-premium', async (request) => {
    guard(request);
    const cityParam = (request.query as { city?: string }).city;
    return computeSafeRoomPremium(holder.get(), cityParam || undefined);
  });
}

function trackClient(request: FastifyRequest, tracker: ScraperTracker): string {
  const userAgent = request.headers['user-agent'];
  const clientId = ScraperTracker.clientId(
    request.ip,
    typeof userAgent === 'string' ? userAgent : undefined,
  );
  tracker.track(clientId);
  return clientId;
}
