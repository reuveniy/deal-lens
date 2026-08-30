import type { AskResponse } from '@deallens/shared';
import { QuerySpecSchema } from '@deallens/shared';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { poisonResult } from '../antiscrape/poison.ts';
import { ScraperTracker } from '../antiscrape/tracker.ts';
import { executeQuery } from '../engine/query.ts';
import type { StoreHolder } from '../engine/store.ts';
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

  const guard = (request: FastifyRequest): string => {
    const clientId = trackClient(request, tracker);
    return clientId;
  };

  app.post('/api/query', async (request, reply) => {
    const clientId = guard(request);
    const parsed = QuerySpecSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_spec' });
    let result = executeQuery(holder.get(), parsed.data);
    if (tracker.isFlagged(clientId)) {
      result = poisonResult(result, clientId);
      tracker.recordPoisoned(clientId);
      scraperPoisoned.inc();
    }
    return result;
  });

  app.post('/api/ask', async (request, reply) => {
    const clientId = guard(request);
    const body = request.body as { question?: string };
    const question = (body?.question ?? '').trim();
    if (!question || question.length > 500)
      return reply.code(400).send({ error: 'invalid_question' });

    const store = holder.get();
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
    const poisoned = tracker.isFlagged(clientId);
    if (poisoned) {
      result = poisonResult(result, clientId);
      tracker.recordPoisoned(clientId);
      scraperPoisoned.inc();
    }

    // narration runs on the (possibly poisoned) result — a flagged scraper gets
    // internally consistent fake numbers, never a tell
    const narration = mode === 'llm' ? await spine.narrate(question, result) : null;

    const response: AskResponse = {
      result,
      narration,
      mode,
      citedDealIds: result.deals.slice(0, 5).map((d) => d.deal_id),
    };
    return response;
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
