import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Deal } from '@deallens/shared';
import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { DealStore, StoreHolder } from '../src/engine/store.ts';
import type { MailSender } from '../src/mail/sender.ts';
import { ContactConfig } from '../src/state/contactConfig.ts';

interface SentMail {
  to: string;
  replyTo: string;
  subject: string;
  text: string;
}

/** A MailSender stub that records sends instead of hitting SMTP. */
function fakeMail(configured: boolean, sent: SentMail[]): MailSender {
  return {
    configured: () => configured,
    address: () => (configured ? 'platform@gmail.com' : null),
    async send(opts: SentMail) {
      sent.push(opts);
    },
  } as unknown as MailSender;
}

function deal(id: string, city: string): Deal {
  return {
    deal_id: id,
    city,
    settlement_code: null,
    neighborhood: null,
    street: null,
    property_type: null,
    rooms: null,
    size_sqm: null,
    floor: null,
    total_floors: null,
    year_built: null,
    condition: null,
    has_elevator: null,
    has_parking: null,
    has_balcony: null,
    has_safe_room: null,
    deal_date: null,
    price_nis: null,
    price_per_sqm: null,
    source: 'רשות המסים',
    price_per_sqm_calc: null,
  };
}

async function buildApp(opts: { mailConfigured?: boolean } = {}) {
  // Isolate the JSON inbox in a temp dir; set before company.ts imports config.
  const stateDir = mkdtempSync(path.join(tmpdir(), 'dl-company-'));
  process.env.STATE_DIR = stateDir;
  const { registerCompanyRoutes } = await import('../src/routes/company.ts');
  const store = new DealStore([
    deal('A1', 'תל אביב-יפו'),
    deal('A2', 'תל אביב-יפו'),
    deal('B1', 'חולון'),
  ]);
  const app = Fastify();
  const sent: SentMail[] = [];
  const mail = fakeMail(opts.mailConfigured ?? false, sent);
  const contactConfig = new ContactConfig(stateDir, 'inbox@example.com');
  registerCompanyRoutes(app, { holder: new StoreHolder(store), mail, contactConfig });
  return { app, store, sent, contactConfig };
}

describe('company routes', () => {
  it('GET /api/pulse returns real store numbers', async () => {
    const { app, store } = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/pulse' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.deals).toBe(store.deals.length); // 3
    expect(body.cities).toBe(store.cities.length); // 2 distinct
    expect(body.lastRefresh).toBe(store.builtAt);
  });

  it('POST /api/contact stores a valid submission', async () => {
    const { app } = await buildApp();
    const res = await app.inject({
      method: 'POST',
      url: '/api/contact',
      payload: {
        name: 'Dana Levi',
        email: 'dana@example.com',
        topic: 'data',
        message: 'Found a possible error in a Holon deal price.',
      },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().ok).toBe(true);
  });

  it('POST /api/contact emails the configured recipient with Reply-To the submitter', async () => {
    const { app, sent, contactConfig } = await buildApp({ mailConfigured: true });
    const res = await app.inject({
      method: 'POST',
      url: '/api/contact',
      payload: {
        name: 'Dana Levi',
        email: 'dana@example.com',
        topic: 'data',
        message: 'Found a possible error in a Holon deal price.',
      },
    });
    expect(res.statusCode).toBe(200);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.to).toBe(contactConfig.recipient()); // inbox@example.com (the default)
    expect(sent[0]?.replyTo).toBe('dana@example.com');
    expect(sent[0]?.text).toContain('Found a possible error');
  });

  it('POST /api/contact does not send when mail is unconfigured (inbox only)', async () => {
    const { app, sent } = await buildApp({ mailConfigured: false });
    const res = await app.inject({
      method: 'POST',
      url: '/api/contact',
      payload: {
        name: 'Dana Levi',
        email: 'dana@example.com',
        topic: 'general',
        message: 'Just saying hello to the team here.',
      },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().ok).toBe(true);
    expect(sent).toHaveLength(0);
  });

  it('POST /api/contact rejects invalid input (short message)', async () => {
    const { app } = await buildApp();
    const res = await app.inject({
      method: 'POST',
      url: '/api/contact',
      payload: { name: 'X', email: 'not-an-email', topic: 'nope', message: 'hi' },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().ok).toBe(false);
  });

  it('POST /api/contact silently drops honeypot-tripped submissions', async () => {
    const { app } = await buildApp();
    const res = await app.inject({
      method: 'POST',
      url: '/api/contact',
      payload: {
        name: 'Spam Bot',
        email: 'bot@example.com',
        topic: 'general',
        message: 'Buy cheap watches now!!!',
        website: 'http://spam.example',
      },
    });
    // Deception: a filled honeypot gets a fake success and is stored nowhere.
    expect(res.statusCode).toBe(200);
    expect(res.json().ok).toBe(true);
  });
});
