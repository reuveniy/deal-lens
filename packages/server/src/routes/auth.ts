import type { FastifyInstance } from 'fastify';
import { issueSession, readSession } from '../auth/session.ts';
import { config } from '../config.ts';

export function registerAuthRoutes(app: FastifyInstance): void {
  app.get('/api/auth/me', async (request) => {
    const session = readSession(request);
    return {
      email: session?.email ?? null,
      isAdmin: session ? config.adminEmails.includes(session.email.toLowerCase()) : false,
    };
  });

  // Google OIDC lands here later (authorization-code flow). Until a client id
  // is provisioned, local development uses an explicit opt-in bypass.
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
