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
import type { MailSender } from '../mail/sender.ts';
import type { ContactConfig } from '../state/contactConfig.ts';
import { JsonState } from '../state/jsonState.ts';

export interface CompanyDeps {
  holder: StoreHolder;
  mail: MailSender;
  contactConfig: ContactConfig;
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
 *   POST /api/contact — contact-form submissions: always written to a JSON inbox
 *                       on the volume (atomic, durable audit), and — when the
 *                       platform Gmail sender is configured (admin) — also emailed
 *                       to the admin-set recipient with Reply-To the submitter.
 */
export function registerCompanyRoutes(app: FastifyInstance, deps: CompanyDeps): void {
  const { holder, mail, contactConfig } = deps;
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

    // Best-effort email to the admin-set recipient. The inbox is the source of
    // truth; a send failure (or no mail configured) never fails the submission.
    if (mail.configured()) {
      try {
        await mail.send({
          to: contactConfig.recipient(),
          replyTo: entry.email,
          subject: `[DealLens · ${entry.topic}] פנייה חדשה מ-${entry.name}`,
          text: [
            `שם: ${entry.name}`,
            `אימייל: ${entry.email}`,
            `נושא: ${entry.topic}`,
            `התקבל: ${entry.receivedAt}`,
            '',
            entry.message,
          ].join('\n'),
        });
      } catch (err) {
        app.log.warn({ err, id: entry.id }, 'contact email send failed (stored in inbox)');
      }
    }
    return { ok: true };
  });
}
