import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  BANKS,
  type DelegationStatus,
  MortgageApplicationSchema,
  type SendResult,
} from '@deallens/shared';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { readSession } from '../auth/session.ts';
import { config } from '../config.ts';
import type { MailSender } from '../mail/sender.ts';
import { JsonState } from '../state/jsonState.ts';

// Per-user send-on-behalf grant + uploaded salary docs live on the volume.
const GrantSchema = z.record(
  z.string(), // email
  z.object({ granted: z.boolean(), phone: z.string().nullable(), docs: z.array(z.string()) }),
);

export interface BankDeps {
  mail: MailSender;
}

export function registerBankRoutes(app: FastifyInstance, deps: BankDeps): void {
  const { mail } = deps;
  const grants = new JsonState(config.stateDir, 'mortgage-grants', GrantSchema, {});
  const uploadRoot = path.join(config.stateDir, 'salary-docs');
  mkdirSync(uploadRoot, { recursive: true });

  const requireUser = (request: FastifyRequest): string | null => {
    const session = readSession(request);
    return session?.email ?? null;
  };

  // Static bank list (with brand info for the UI).
  app.get('/api/banks', async () => ({ banks: BANKS }));

  // Delegation status for the current user + whether the platform sender is set.
  app.get('/api/mortgage/delegation', async (request): Promise<DelegationStatus> => {
    const email = requireUser(request);
    const g = email ? grants.load()[email] : undefined;
    return {
      platformConfigured: mail.configured(),
      userGranted: g?.granted ?? false,
      senderAddress: mail.address(),
    };
  });

  // Validate send-on-behalf — the buyer does NOT self-approve. Delegation is
  // granted only when the system PROVES it can send on the buyer's behalf: it
  // sends a one-time coded email from the platform (Reply-To the buyer) to the
  // platform's own inbox and confirms via IMAP that it arrived (matching the
  // code in the subject). Only on a confirmed round-trip is the grant recorded.
  app.post('/api/mortgage/delegation/validate', async (request, reply) => {
    const email = requireUser(request);
    if (!email) return reply.code(401).send({ error: 'not_authenticated' });
    if (!mail.configured())
      return reply.code(503).send({ granted: false, reason: 'platform_not_configured' });
    const verified = await mail.verifyDelegation(email);
    if (!verified) return reply.code(422).send({ granted: false, reason: 'verification_failed' });
    const all = grants.load();
    all[email] = { granted: true, phone: all[email]?.phone ?? null, docs: all[email]?.docs ?? [] };
    grants.save(all);
    return { granted: true, validated: true };
  });

  // Upload one salary document (PDF/scan). Requires login + multipart.
  app.post('/api/mortgage/documents', async (request, reply) => {
    const email = requireUser(request);
    if (!email) return reply.code(401).send({ error: 'not_authenticated' });
    const file = await request.file();
    if (!file) return reply.code(400).send({ error: 'no_file' });
    if (!/pdf|image\//.test(file.mimetype))
      return reply.code(415).send({ error: 'pdf_or_image_only' });
    const userDir = path.join(uploadRoot, Buffer.from(email).toString('hex'));
    mkdirSync(userDir, { recursive: true });
    const safe = `${Date.now()}-${file.filename.replace(/[^\w.\-]+/g, '_')}`;
    const dest = path.join(userDir, safe);
    const buf = await file.toBuffer();
    writeFileSync(dest, buf);
    const all = grants.load();
    const g = all[email] ?? { granted: false, phone: null, docs: [] };
    g.docs = [...g.docs, dest].slice(-3); // keep the last 3
    all[email] = g;
    grants.save(all);
    return { uploaded: g.docs.length };
  });

  // Send the mortgage-approval requests to the selected banks (requires login,
  // granted delegation, phone, and >=1 salary doc).
  app.post('/api/mortgage/send', async (request, reply) => {
    const email = requireUser(request);
    if (!email) return reply.code(401).send({ error: 'not_authenticated' });
    const parsed = MortgageApplicationSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_application' });
    if (!mail.configured()) return reply.code(503).send({ error: 'platform_not_configured' });
    const all = grants.load();
    const g = all[email];
    if (!g?.granted) return reply.code(412).send({ error: 'delegation_not_granted' });
    if (g.docs.length === 0) return reply.code(412).send({ error: 'no_documents' });
    // persist phone on the grant
    g.phone = parsed.data.phone;
    all[email] = g;
    grants.save(all);

    const attachments = g.docs.map((p, i) => ({
      filename: `salary-${i + 1}${path.extname(p)}`,
      path: p,
    }));
    const sent: SendResult['sent'] = [];
    for (const bankId of parsed.data.bankIds) {
      const bank = BANKS.find((b) => b.id === bankId);
      if (!bank) {
        sent.push({ bankId, ok: false, error: 'unknown_bank' });
        continue;
      }
      const subject = `בקשה לאישור עקרוני למשכנתא — ${parsed.data.budget.toLocaleString('he-IL')} ₪`;
      const text = [
        `שלום ${bank.nameHe},`,
        '',
        `מבקש/ת אישור עקרוני למשכנתא בסכום כולל של ${parsed.data.budget.toLocaleString('he-IL')} ₪.`,
        `טלפון: ${parsed.data.phone}`,
        `מצב משפחתי: ${parsed.data.maritalStatus === 'married' ? 'נשוי/אה' : 'רווק/ה'}`,
        '',
        'מצורפות 3 תלושי שכר אחרונים.',
        `נשלח דרך DealLens בשם ${email}.`,
      ].join('\n');
      try {
        await mail.send({ to: bank.email, replyTo: email, subject, text, attachments });
        sent.push({ bankId, ok: true, error: null });
      } catch (err) {
        sent.push({ bankId, ok: false, error: err instanceof Error ? err.message : 'send_failed' });
      }
    }
    const response: SendResult = { sent, allOk: sent.every((s) => s.ok) };
    return response;
  });
}
