import { randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { GoogleConfigManager } from '../auth/googleConfig.ts';
import { issueSession, readSession } from '../auth/session.ts';
import { config } from '../config.ts';

const STATE_COOKIE = 'dl_oauth_state';
const RETURN_COOKIE = 'dl_oauth_return';
const GOOGLE_AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN = 'https://oauth2.googleapis.com/token';

export interface AuthDeps {
  googleConfig: GoogleConfigManager;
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

export function registerAuthRoutes(app: FastifyInstance, deps: AuthDeps): void {
  const { googleConfig } = deps;

  app.get('/api/auth/me', async (request) => {
    const session = readSession(request);
    return {
      email: session?.email ?? null,
      isAdmin: session ? config.adminEmails.includes(session.email.toLowerCase()) : false,
      googleEnabled: googleConfig.configured(),
      devLoginEnabled: config.devAdmin,
    };
  });

  app.post('/api/auth/logout', async (_request, reply) => {
    reply.clearCookie('dl_session', { path: '/' });
    return { ok: true };
  });

  // Google OIDC authorization-code flow. Registered unconditionally and gated at
  // request time on googleConfig.configured(), so credentials set from /admin
  // take effect without a restart.
  app.get('/api/auth/google/start', async (request, reply) => {
    const clientId = googleConfig.clientId();
    if (!clientId || !googleConfig.configured()) {
      return reply.redirect(
        `${safeReturn((request.query as { returnTo?: string }).returnTo)}?login=unavailable`,
      );
    }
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
      client_id: clientId,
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
    const email = await exchangeCode(q.code, googleConfig, app);
    if (!email) return reply.redirect(`${returnTo}?login=failed`);
    issueSession(reply, email);
    return reply.redirect(returnTo);
  });

  // Local development only: a signed-in NON-admin session for premium/buyer
  // testing. It never signs in as an allowlisted email, so /admin still requires
  // a real Google login even in dev.
  if (config.devAdmin) {
    app.post('/api/auth/dev-login', async (_request, reply) => {
      const email = config.devLoginEmail;
      issueSession(reply, email);
      return { email };
    });
    app.log.warn(
      'DEV_ADMIN=1 — /api/auth/dev-login is enabled (non-admin). Never use in production.',
    );
  }
}

async function exchangeCode(
  code: string,
  googleConfig: GoogleConfigManager,
  app: FastifyInstance,
): Promise<string | null> {
  const clientId = googleConfig.clientId();
  const clientSecret = googleConfig.clientSecret();
  if (!clientId || !clientSecret) return null;
  try {
    const res = await fetch(GOOGLE_TOKEN, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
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
