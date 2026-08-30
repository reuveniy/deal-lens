import { createHmac, timingSafeEqual } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { config } from '../config.ts';

const COOKIE = 'dl_session';

interface Session {
  email: string;
  exp: number; // unix seconds
}

function sign(payload: string): string {
  return createHmac('sha256', config.sessionSecret).update(payload).digest('base64url');
}

export function issueSession(reply: FastifyReply, email: string): void {
  const session: Session = { email, exp: Math.floor(Date.now() / 1000) + 7 * 24 * 3600 };
  const payload = Buffer.from(JSON.stringify(session)).toString('base64url');
  reply.setCookie(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 7 * 24 * 3600,
  });
}

export function readSession(request: FastifyRequest): Session | null {
  const raw = request.cookies[COOKIE];
  if (!raw) return null;
  const dot = raw.lastIndexOf('.');
  if (dot === -1) return null;
  const payload = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  const expected = sign(payload);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString()) as Session;
    if (session.exp < Date.now() / 1000) return null;
    return session;
  } catch {
    return null;
  }
}

/** Route guard: admin = valid session + allowlisted email. */
export function requireAdmin(request: FastifyRequest, reply: FastifyReply): boolean {
  const session = readSession(request);
  if (!session || !config.adminEmails.includes(session.email.trim().toLowerCase())) {
    reply.code(session ? 403 : 401).send({ error: session ? 'not_admin' : 'not_authenticated' });
    return false;
  }
  return true;
}
