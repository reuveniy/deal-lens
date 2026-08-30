import { randomUUID } from 'node:crypto';
import {
  ContactInputSchema,
  type ContactMessage,
  type ContactResult,
  type Pulse,
} from '@deallens/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { config } from '../config.ts';
import type { StoreHolder } from '../engine/store.ts';
import { JsonState } from '../state/jsonState.ts';

export interface CompanyDeps {
  holder: StoreHolder;
}

const InboxSchema = z.array(
  z.object({
    id: z.string(),
    receivedAt: z.string(),
    name: z.string(),
    email: z.string(),
    topic: z.enum(['general', 'data', 'api', 'accessibility']),
    message: z.string(),
  }),
);

/**
 * Company-shell endpoints:
 *   GET  /api/pulse   — live market-pulse numbers straight from the in-memory
 *                       store (deals count, distinct cities, last build time).
 *                       Never invented — spec constraint 5.
 *   POST /api/contact — contact-form submissions to a JSON inbox on the volume
 *                       (atomic write via JsonState; no email backend in Phase 1).
 */
export function registerCompanyRoutes(app: FastifyInstance, deps: CompanyDeps): void {
  const { holder } = deps;
  const inbox = new JsonState(config.stateDir, 'contact-inbox', InboxSchema, []);

  app.get('/api/pulse', async (): Promise<Pulse> => {
    const store = holder.get();
    return {
      deals: store.deals.length,
      cities: store.cities.length,
      lastRefresh: store.builtAt,
    };
  });

  app.post('/api/contact', async (request, reply): Promise<ContactResult> => {
    const parsed = ContactInputSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      reply.code(400);
      return { ok: false };
    }
    // Honeypot tripped — pretend success, store nothing (spec §6 abuse handling).
    if (parsed.data.website) return { ok: true };

    const entry: ContactMessage = {
      id: randomUUID(),
      receivedAt: new Date().toISOString(),
      name: parsed.data.name,
      email: parsed.data.email,
      topic: parsed.data.topic,
      message: parsed.data.message,
    };
    const current = inbox.load();
    // Keep the inbox bounded (most-recent 500) so the JSON file never grows unbounded.
    inbox.save([...current, entry].slice(-500));
    return { ok: true };
  });
}
