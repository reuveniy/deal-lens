import { randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { issueSession, readSession } from '../auth/session.ts';
import { config } from '../config.ts';

const STATE_COOKIE = 'dl_oauth_state';
const RETURN_COOKIE = 'dl_oauth_return';
const GOOGLE_AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN = 'https://oauth2.googleapis.com/token';

function googleConfigured(): boolean {
  return Boolean(config.googleClientId && config.googleClientSecret);
}

function redirectUri(): string {
  return `${config.publicUrl.replace(/\/$/, '')}/api/auth/google/callback`;
}

/** Only same-origin relative paths may be used as a post-login return target. */
function safeReturn(raw: unknown): string {
  const v = typeof raw === 'string' ? raw : '';
  return v.startsWith('/') && !v.startsWith('//') ? v : '/buy/mortgage';
}

/** Decode a JWT payload without signature check — safe only for an id_token
 *  obtained directly from Google's token endpoint over TLS with our secret. */
function decodeIdToken(idToken: string): { email?: string; email_verified?: boolean } | null {
  const part = idToken.split('.')[1];
  if (!part) return null;
  try {
    return JSON.parse(Buffer.from(part, 'base64url').toString());
  } catch {
    return null;
  }
}

export function registerAuthRoutes(app: FastifyInstance): void {
  app.get('/api/auth/me', async (request) => {
    const session = readSession(request);
    return {
      email: session?.email ?? null,
      isAdmin: session ? config.adminEmails.includes(session.email.toLowerCase()) : false,
      googleEnabled: googleConfigured(),
      devLoginEnabled: config.devAdmin,
    };
  });

  app.post('/api/auth/logout', async (_request, reply) => {
    reply.clearCookie('dl_session', { path: '/' });
    return { ok: true };
  });

  // Google OIDC authorization-code flow.
  if (googleConfigured()) {
    app.get('/api/auth/google/start', async (request, reply) => {
      const state = randomBytes(16).toString('hex');
      const returnTo = safeReturn((request.query as { returnTo?: string }).returnTo);
      const cookieOpts = {
        httpOnly: true,
        sameSite: 'lax' as const,
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 600,
      };
      reply.setCookie(STATE_COOKIE, state, cookieOpts);
      reply.setCookie(RETURN_COOKIE, returnTo, cookieOpts);
      const params = new URLSearchParams({
        client_id: config.googleClientId as string,
        redirect_uri: redirectUri(),
        response_type: 'code',
        scope: 'openid email',
        state,
        prompt: 'select_account',
      });
      return reply.redirect(`${GOOGLE_AUTH}?${params.toString()}`);
    });

    app.get('/api/auth/google/callback', async (request, reply) => {
      const q = request.query as { code?: string; state?: string };
      const expectedState = request.cookies[STATE_COOKIE];
      const returnTo = safeReturn(request.cookies[RETURN_COOKIE]);
      reply.clearCookie(STATE_COOKIE, { path: '/' });
      reply.clearCookie(RETURN_COOKIE, { path: '/' });
      if (!q.code || !q.state || !expectedState || q.state !== expectedState) {
        return reply.redirect(`${returnTo}?login=failed`);
      }
      const email = await exchangeCode(q.code, app);
      if (!email) return reply.redirect(`${returnTo}?login=failed`);
      issueSession(reply, email);
      return reply.redirect(returnTo);
    });
  }

  // Local development only: an explicit opt-in bypass when Google is not wired up.
  if (config.devAdmin) {
    app.post('/api/auth/dev-login', async (request, reply) => {
      const body = request.body as { email?: string };
      const email = body?.email ?? config.adminEmails[0] ?? 'dev@localhost';
      issueSession(reply, email);
      return { email };
    });
    app.log.warn('DEV_ADMIN=1 — /api/auth/dev-login is enabled. Never use in production.');
  }
}

async function exchangeCode(code: string, app: FastifyInstance): Promise<string | null> {
  try {
    const res = await fetch(GOOGLE_TOKEN, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: config.googleClientId as string,
        client_secret: config.googleClientSecret as string,
        redirect_uri: redirectUri(),
        grant_type: 'authorization_code',
      }),
    });
    if (!res.ok) {
      app.log.warn({ status: res.status }, 'google token exchange failed');
      return null;
    }
    const body = (await res.json()) as { id_token?: string };
    if (!body.id_token) return null;
    const claims = decodeIdToken(body.id_token);
    if (!claims?.email || claims.email_verified === false) return null;
    return claims.email.toLowerCase();
  } catch (err) {
    app.log.warn({ err }, 'google token exchange error');
    return null;
  }
}
