import path from 'node:path';

// Repo root: this file lives at packages/server/src/.
export const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..');

export const config = {
  port: Number(process.env.PORT ?? 3000),
  metricsPort: Number(process.env.METRICS_PORT ?? 9464),
  host: process.env.HOST ?? '0.0.0.0',
  // Metrics must never be publicly reachable — bound to localhost unless overridden.
  metricsHost: process.env.METRICS_HOST ?? '127.0.0.1',

  dataDir: process.env.DATA_DIR ?? path.join(REPO_ROOT, 'data'),
  // Mutable runtime state (LLM key, scraper flags, recompute status). On the
  // droplet this points at the persistent volume; locally it's a gitignored dir.
  stateDir: process.env.STATE_DIR ?? path.join(REPO_ROOT, '.state'),

  // Comma-separated admin emails. Empty = nobody passes (except devAdmin below).
  adminEmails: (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),

  // Local development only: NEVER set in production. Grants an "admin" session
  // via POST /api/auth/dev-login without Google OIDC (which needs a client id).
  devAdmin: process.env.DEV_ADMIN === '1',

  sessionSecret: process.env.SESSION_SECRET ?? 'dev-only-secret-change-me',

  // Seed LLM key from env on first boot (spec §6 Runtime config).
  llmProviderSeed: process.env.LLM_PROVIDER ?? null,
  llmKeySeed: process.env.LLM_API_KEY ?? null,
} as const;
