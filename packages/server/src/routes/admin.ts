import { LlmKeyUpdateSchema, type Overview, SourceIdSchema } from '@deallens/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { ScraperTracker } from '../antiscrape/tracker.ts';
import type { GoogleConfigManager } from '../auth/googleConfig.ts';
import { requireAdmin } from '../auth/session.ts';
import type { StoreHolder } from '../engine/store.ts';
import type { LlmKeyManager } from '../llm/keys.ts';
import type { LlmSpine } from '../llm/provider.ts';
import type { MailSender } from '../mail/sender.ts';
import { registry } from '../metrics/index.ts';
import type { Recomputer } from '../pipeline/recompute.ts';
import { buildSourcePreview, listSources, madlanQuality } from '../pipeline/sources.ts';
import type { ContactConfig } from '../state/contactConfig.ts';

export interface AdminDeps {
  holder: StoreHolder;
  recomputer: Recomputer;
  keys: LlmKeyManager;
  tracker: ScraperTracker;
  mail: MailSender;
  googleConfig: GoogleConfigManager;
  contactConfig: ContactConfig;
  spine: LlmSpine;
}

export function registerAdminRoutes(app: FastifyInstance, deps: AdminDeps): void {
  const { holder, recomputer, keys, tracker, mail, googleConfig, contactConfig, spine } = deps;

  // every admin route is gated
  app.addHook('onRequest', async (request, reply) => {
    if (!request.url.startsWith('/api/admin/')) return;
    if (!requireAdmin(request, reply)) return reply;
  });

  app.get('/api/admin/overview', async (): Promise<Overview> => {
    const store = holder.get();
    const metrics = await registry.getMetricsAsJSON();
    const counterTotal = (
      name: string,
      match?: (labels: Record<string, string>) => boolean,
    ): number => {
      const m = metrics.find((x) => x.name === name);
      if (!m || !('values' in m)) return 0;
      const values = m.values as { value: number; labels?: Record<string, string> }[];
      return values.reduce((a, v) => (match && !match(v.labels ?? {}) ? a : a + v.value), 0);
    };
    // Actual model calls = every metered outcome except cache hits (free) and
    // rate-limited skips (never sent).
    const modelCalls = counterTotal(
      'llm_requests_total',
      (l) => l.outcome !== 'cache-hit' && l.outcome !== 'rate-limited',
    );
    const keyStatus = keys.status();
    return {
      store: {
        dealsLoaded: store.deals.length,
        cities: store.cities,
        swappedAt: holder.swappedAt,
      },
      madlanQuality: madlanQuality(),
      recompute: recomputer.getStatus(),
      sources: listSources(),
      requestsToday: counterTotal('http_requests_total'),
      llm: {
        provider: keyStatus.provider,
        keyLast4: keyStatus.keyLast4,
        validatedAt: keyStatus.validatedAt,
        costTodayUsd: counterTotal('llm_cost_usd_total'),
        calls: Math.round(modelCalls),
        tokensIn: Math.round(counterTotal('llm_tokens_total', (l) => l.direction === 'in')),
        tokensOut: Math.round(counterTotal('llm_tokens_total', (l) => l.direction === 'out')),
        burstAvailable: spine.limiter.available(),
      },
      scraperFlags: tracker.list().length,
    };
  });

  app.get('/api/admin/sources', async () => ({
    sources: listSources(),
    recompute: recomputer.getStatus(),
  }));

  app.post('/api/admin/sources/:id/update', async (request, reply) => {
    const parsed = SourceIdSchema.safeParse((request.params as { id: string }).id);
    if (!parsed.success) return reply.code(400).send({ error: 'unknown_source' });
    const { started } = recomputer.trigger(parsed.data);
    if (!started) return reply.code(409).send({ error: 'recompute_already_running' });
    return { started: true, recompute: recomputer.getStatus() };
  });

  app.get('/api/admin/sources/:id/preview', async (request, reply) => {
    const parsed = SourceIdSchema.safeParse((request.params as { id: string }).id);
    if (!parsed.success) return reply.code(400).send({ error: 'unknown_source' });
    const q = request.query as { limit?: string; offset?: string };
    const limitRaw = Number(q.limit ?? 100);
    const limit = Number.isFinite(limitRaw)
      ? Math.min(Math.max(Math.trunc(limitRaw), 1), 500)
      : 100;
    const offsetRaw = Number(q.offset ?? 0);
    const offset = Number.isFinite(offsetRaw) ? Math.max(Math.trunc(offsetRaw), 0) : 0;
    const locale = (request.query as { locale?: string }).locale === 'en' ? 'en' : 'he';
    const search = String((request.query as { search?: string }).search ?? '').slice(0, 100);
    return buildSourcePreview(parsed.data, holder.get(), limit, offset, locale, search);
  });

  app.get('/api/admin/llm-key', async () => keys.status());

  app.post('/api/admin/llm-key', async (request, reply) => {
    const parsed = LlmKeyUpdateSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request' });
    const status = await keys.rotate(
      parsed.data.provider,
      parsed.data.apiKey,
      parsed.data.workspaceId,
    );
    if (!status.valid) return reply.code(422).send({ error: 'key_validation_failed', status });
    return status;
  });

  app.get('/api/admin/scraper-flags', async () => ({ flags: tracker.list() }));

  app.post('/api/admin/scraper-flags/unflag', async (request, reply) => {
    const body = request.body as { clientId?: string };
    if (!body?.clientId) return reply.code(400).send({ error: 'missing_client_id' });
    const removed = tracker.unflag(body.clientId);
    return { removed };
  });

  app.get('/api/admin/mail', async () => ({
    configured: mail.configured(),
    address: mail.address(),
  }));

  app.post('/api/admin/mail', async (request, reply) => {
    const body = request.body as { address?: string; appPassword?: string };
    if (!body?.address || !body?.appPassword)
      return reply.code(400).send({ error: 'invalid_request' });
    const ok = await mail.configure(body.address, body.appPassword);
    if (!ok) return reply.code(422).send({ error: 'smtp_verification_failed' });
    return { configured: true, address: mail.address() };
  });

  // Google OIDC credentials — settable at runtime (spec §6). The secret never
  // leaves the server; status carries only the client-id last-4.
  app.get('/api/admin/google-oauth', async () => googleConfig.status());

  app.post('/api/admin/google-oauth', async (request, reply) => {
    const body = request.body as { clientId?: string; clientSecret?: string };
    if (!body?.clientId?.trim() || !body?.clientSecret?.trim())
      return reply.code(400).send({ error: 'invalid_request' });
    return googleConfig.set(body.clientId, body.clientSecret);
  });

  app.delete('/api/admin/google-oauth', async () => googleConfig.clear());

  app.post('/api/admin/reload', async () => {
    recomputer.reloadStore();
    const store = holder.get();
    return { dealsLoaded: store.deals.length, swappedAt: holder.swappedAt };
  });

  // Contact-form recipient — where /api/contact submissions are emailed. Not a
  // secret, so the full address is returned. Sending also requires the platform
  // Gmail sender (/api/admin/mail) to be configured.
  app.get('/api/admin/contact-email', async () => ({
    recipient: contactConfig.recipient(),
    mailConfigured: mail.configured(),
  }));

  app.post('/api/admin/contact-email', async (request, reply) => {
    const parsed = z.object({ recipient: z.string().email() }).safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_email' });
    contactConfig.setRecipient(parsed.data.recipient);
    return { recipient: contactConfig.recipient(), mailConfigured: mail.configured() };
  });
}
