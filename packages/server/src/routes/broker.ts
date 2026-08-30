import type { BrokerCompsResult, CompsAttributes, ListingResult } from '@deallens/shared';
import { BrokerCompsInputSchema, ListingInputSchema, latinCity } from '@deallens/shared';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ScraperTracker } from '../antiscrape/tracker.ts';
import { computeComps } from '../engine/broker.ts';
import { areaMedianPpsqm, generateListing } from '../engine/listing.ts';
import { type Locale, localeOf, localizeDeal } from '../engine/localize.ts';
import type { DealStore, StoreHolder } from '../engine/store.ts';
import { fallbackCompileComps } from '../llm/fallback.ts';
import type { LlmSpine } from '../llm/provider.ts';

export interface BrokerDeps {
  holder: StoreHolder;
  spine: LlmSpine;
  tracker: ScraperTracker;
}

// Same canonical vocab the buyer compile step uses (kept in sync with query.ts).
const KNOWN_PROPERTY_TYPES = ['דירה', 'דירת גן', 'דירת גג', 'דופלקס', 'פנטהאוז', 'בית פרטי'];
const KNOWN_CONDITIONS = ['חדש מקבלן', 'משופץ', 'שמור', 'במצב טוב', 'דורש שיפוץ'];

/** Broker endpoints: the comps report (#2) via the LLM spine. */
export function registerBrokerRoutes(app: FastifyInstance, deps: BrokerDeps): void {
  const { holder, spine, tracker } = deps;
  const localeFrom = (request: FastifyRequest) =>
    localeOf((request.query as { locale?: string }).locale ?? request.headers['x-locale']);

  // Comps report (#2): a plain-language property description -> LLM-extracted
  // subject attributes -> k-nearest closed comps -> an appraiser memo citing
  // each comp by deal_id. Falls back to a deterministic attribute parse (מצב
  // מוגבל) when the model is unavailable; refuses honestly when comps are thin.
  app.post('/api/brokers/comps', async (request, reply) => {
    trackClient(request, tracker);
    const parsed = BrokerCompsInputSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_input' });

    const store = holder.get();
    const locale = localeFrom(request);
    const ctx = {
      cities: store.cities,
      propertyTypes: KNOWN_PROPERTY_TYPES,
      conditions: KNOWN_CONDITIONS,
    };

    let mode: BrokerCompsResult['mode'] = 'fallback';
    let spec: CompsAttributes | null = null;
    if (spine.available()) {
      spec = await spine.compileComps(parsed.data.description, ctx);
      if (spec !== null) mode = 'llm';
    }
    if (spec === null) spec = fallbackCompileComps(parsed.data.description, store.cities);

    const engine = computeComps(store, spec);

    // Appraiser memo — only when the comp set is real and the model is up. The
    // memo is grounded in the engine's numbers and cites comps by deal_id.
    let memo: string | null = null;
    if (engine.enoughData && mode === 'llm' && spine.available()) {
      const memoContext = {
        subject: spec,
        medianPpsqm: engine.medianPpsqm,
        medianPrice: engine.medianPrice,
        estimatedValue: engine.estimatedValue,
        compCount: engine.compCount,
        comps: engine.comps.slice(0, 6).map((d) => ({
          deal_id: d.deal_id,
          neighborhood: d.neighborhood,
          rooms: d.rooms,
          size_sqm: d.size_sqm,
          year_built: d.year_built,
          price_nis: d.price_nis,
          price_per_sqm: d.price_per_sqm_calc,
          deal_date: d.deal_date,
        })),
      };
      memo = await spine.generateCompsMemo(memoContext, locale);
    }

    const response: BrokerCompsResult = {
      ...engine,
      spec: { ...spec, city: localizeCity(spec.city, locale, store) },
      comps: engine.comps.map((d) => localizeDeal(d, locale, store)),
      memo,
      mode,
    };
    return response;
  });

  // Truth-constrained listing writer (#10): structured property attributes ->
  // a polished Hebrew/English marketing listing, generated deterministically from
  // templates (no LLM). Every sentence and bullet is backed by a supplied
  // attribute; false/unknown amenities are never mentioned, so the copy can never
  // fabricate a feature. Language follows the locale.
  app.post('/api/brokers/listing', async (request, reply) => {
    trackClient(request, tracker);
    const parsed = ListingInputSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_input' });

    const store = holder.get();
    const locale = localeFrom(request);
    const median = areaMedianPpsqm(store, parsed.data);
    const result: ListingResult = generateListing(parsed.data, locale, median);
    return result;
  });
}

/** City label for the extracted attributes: Latin name for the English UI. */
function localizeCity(
  city: string | undefined,
  locale: Locale,
  store: DealStore,
): string | undefined {
  if (!city || locale !== 'en') return city;
  return latinCity(city, store.cityEn) ?? city;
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
