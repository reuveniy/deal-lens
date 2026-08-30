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

  // Comma-separated admin emails (env overrides the default allowlist).
  // Admin access ALWAYS requires a Google sign-in with one of these emails —
  // the dev-login below never grants admin.
  adminEmails: (process.env.ADMIN_EMAILS ?? 'yoseph.reuveni@gmail.com,yny.all@gmail.com')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),

  sessionSecret: process.env.SESSION_SECRET ?? 'dev-only-secret-change-me',

  // Google OIDC (Sign in with Google). All three must be set to enable the
  // authorization-code flow; otherwise the UI falls back to dev-login locally.
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? null,
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? null,
  // Serve HTTPS with a self-signed cert (spec: TLS). On by default; set
  // HTTP_ONLY=1 to force plain HTTP (e.g. behind a TLS-terminating proxy).
  https: process.env.HTTP_ONLY !== '1',

  // Public origin of this server, used to build the OAuth redirect URI
  // (must match an authorized redirect URI in the Google console). Defaults to
  // https to match the self-signed server; override in production.
  publicUrl: process.env.PUBLIC_URL ?? 'https://localhost:3000',

  // Seed LLM key from env on first boot (spec §6 Runtime config).
  llmProviderSeed: process.env.LLM_PROVIDER ?? null,
  llmKeySeed: process.env.LLM_API_KEY ?? null,
  // Default recipient for contact-form submissions; admin-editable at runtime.
  contactRecipientSeed: process.env.CONTACT_RECIPIENT ?? 'yoseph.reuveni@gmail.com',
} as const;
