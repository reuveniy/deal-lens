import { existsSync } from 'node:fs';
import path from 'node:path';
import fastifyCookie from '@fastify/cookie';
import fastifyMultipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance } from 'fastify';
import { ScraperTracker } from './antiscrape/tracker.ts';
import { GoogleConfigManager } from './auth/googleConfig.ts';
import { REPO_ROOT, config } from './config.ts';
import { StoreHolder, loadStore } from './engine/store.ts';
import { LlmKeyManager } from './llm/keys.ts';
import { LlmSpine } from './llm/provider.ts';
import { MailSender } from './mail/sender.ts';
import {
  dealsLoaded,
  httpDuration,
  httpRequests,
  registry,
  storeSwapTimestamp,
} from './metrics/index.ts';
import { Recomputer } from './pipeline/recompute.ts';
import { registerAdminRoutes } from './routes/admin.ts';
import { registerAdvisorsRoutes } from './routes/advisors.ts';
import { registerAuthRoutes } from './routes/auth.ts';
import { registerBankRoutes } from './routes/banks.ts';
import { registerBrokerRoutes } from './routes/broker.ts';
import { registerCompanyRoutes } from './routes/company.ts';
import { registerInvestRoutes } from './routes/invest.ts';
import { registerQueryRoutes } from './routes/query.ts';
import { registerSellerRoutes } from './routes/seller.ts';
import { ContactConfig } from './state/contactConfig.ts';
import { ensureSelfSignedCert } from './tls.ts';

// ---- load data before accepting traffic --------------------------------------
const { store, files, dropped } = loadStore(config.dataDir);
const holder = new StoreHolder(store);
dealsLoaded.set(store.deals.length);
storeSwapTimestamp.set(Date.now() / 1000);

const keys = new LlmKeyManager(config.stateDir, {
  provider: config.llmProviderSeed,
  apiKey: config.llmKeySeed,
});
const tracker = new ScraperTracker(config.stateDir);
const mail = new MailSender(config.stateDir);
const googleConfig = new GoogleConfigManager(config.stateDir, {
  clientId: config.googleClientId,
  clientSecret: config.googleClientSecret,
});
const contactConfig = new ContactConfig(config.stateDir, config.contactRecipientSeed);

// ---- app server ---------------------------------------------------------------
// HTTPS with a self-signed cert by default (HTTP_ONLY=1 to opt out, e.g. behind
// a TLS-terminating proxy). Falls back to HTTP if openssl/cert is unavailable.
const tls = config.https ? ensureSelfSignedCert(config.stateDir) : null;
// The https option infers a secure-server instance type; cast back to the
// default FastifyInstance so route registrars typed for it stay compatible.
const app: FastifyInstance = tls
  ? (Fastify({
      logger: true,
      https: { key: tls.key, cert: tls.cert },
    }) as unknown as FastifyInstance)
  : Fastify({ logger: true });
await app.register(fastifyCookie);
await app.register(fastifyMultipart, { limits: { fileSize: 15 * 1024 * 1024 } });

const recomputer = new Recomputer(holder, app.log);

// route-class instrumentation
app.addHook('onResponse', async (request, reply) => {
  const route = request.url.startsWith('/api/admin')
    ? 'admin'
    : request.url.startsWith('/api')
      ? 'engine'
      : 'static';
  httpRequests.inc({ route, method: request.method, status: String(reply.statusCode) });
  httpDuration.observe({ route }, reply.elapsedTime / 1000);
});

app.get('/api/health', async () => ({
  ok: true,
  dealsLoaded: holder.get().deals.length,
  swappedAt: holder.swappedAt,
}));

// One spine for every LLM route: a single response cache and a single global
// rate-limit bucket — per-route instances would each get their own budget.
const spine = new LlmSpine(keys);

registerAuthRoutes(app, { googleConfig });
registerAdminRoutes(app, {
  holder,
  recomputer,
  keys,
  tracker,
  mail,
  googleConfig,
  contactConfig,
  spine,
});
registerQueryRoutes(app, { holder, spine, tracker });
registerAdvisorsRoutes(app, { holder, tracker });
registerSellerRoutes(app, { holder, spine, tracker });
registerBrokerRoutes(app, { holder, spine, tracker });
registerInvestRoutes(app, { holder, tracker });
registerBankRoutes(app, { mail });
registerCompanyRoutes(app, { holder, mail, contactConfig });

// Built web app + storybook, served same-host (project rule). In dev, the web
// app runs via Vite on its own port proxying /api here; the built assets are
// what production serves.
const webDist = path.join(REPO_ROOT, 'packages', 'web', 'dist');
const storybookDist = path.join(REPO_ROOT, 'packages', 'web', 'storybook-static');
if (existsSync(webDist)) {
  await app.register(fastifyStatic, { root: webDist, prefix: '/' });
  app.setNotFoundHandler((request, reply) => {
    if (request.url.startsWith('/api')) return reply.code(404).send({ error: 'not_found' });
    return reply.sendFile('index.html');
  });
}
if (existsSync(storybookDist)) {
  await app.register(fastifyStatic, {
    root: storybookDist,
    prefix: '/storybook/',
    decorateReply: false,
  });
}

// ---- internal metrics server (never public) -----------------------------------
const metricsApp = Fastify();
metricsApp.get('/metrics', async (_req, reply) => {
  reply.header('Content-Type', registry.contentType);
  return registry.metrics();
});

await app.listen({ port: config.port, host: config.host });
await metricsApp.listen({ port: config.metricsPort, host: config.metricsHost });
app.log.info(
  `deals=${store.deals.length} files=${files.length} dropped=${dropped} · ${
    tls ? 'https' : 'http'
  } · metrics on ${config.metricsHost}:${config.metricsPort}`,
);
if (config.https && !tls) {
  app.log.warn('HTTPS requested but no cert (openssl missing?) — serving HTTP.');
}
// Auth diagnostic: how many admin emails loaded, and whether an env override is
// in effect. If this logs 0 (or a list that omits your email), that's why
// /admin returns not_admin — unset/fix ADMIN_EMAILS and restart.
app.log.info(
  `auth: ${config.adminEmails.length} admin email(s) loaded · ADMIN_EMAILS env ${
    process.env.ADMIN_EMAILS === undefined ? 'unset (using default allowlist)' : 'SET (overriding)'
  } · google ${googleConfig.configured() ? 'configured' : 'not configured'}`,
);
