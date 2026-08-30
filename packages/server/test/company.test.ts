import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Deal } from '@deallens/shared';
import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { DealStore, StoreHolder } from '../src/engine/store.ts';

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

async function buildApp() {
  // Isolate the JSON inbox in a temp dir; set before company.ts imports config.
  process.env.STATE_DIR = mkdtempSync(path.join(tmpdir(), 'dl-company-'));
  const { registerCompanyRoutes } = await import('../src/routes/company.ts');
  const store = new DealStore([
    deal('A1', 'תל אביב-יפו'),
    deal('A2', 'תל אביב-יפו'),
    deal('B1', 'חולון'),
  ]);
  const app = Fastify();
  registerCompanyRoutes(app, { holder: new StoreHolder(store) });
  return { app, store };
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
