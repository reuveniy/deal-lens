import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fc, test } from '@fast-check/vitest';
import { afterAll, describe, expect } from 'vitest';
import { ScraperTracker } from '../src/antiscrape/tracker.ts';

const dir = mkdtempSync(path.join(tmpdir(), 'deallens-tracker-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('ScraperTracker', () => {
  test.prop([fc.integer({ min: 1, max: 1000 })])(
    'clients at or under the hourly limit are never flagged',
    (n) => {
      const tracker = new ScraperTracker(mkdtempSync(path.join(dir, 'a-')));
      const t0 = Date.parse('2026-08-29T10:00:00Z');
      for (let i = 0; i < n; i++) tracker.track('client-x', t0 + i * 10);
      expect(tracker.isFlagged('client-x', t0 + n * 10)).toBe(false);
    },
  );

  test('a client crossing the limit is flagged, persists, expires after 24h, and can be unflagged', () => {
    const stateDir = mkdtempSync(path.join(dir, 'b-'));
    const tracker = new ScraperTracker(stateDir);
    // Anchor to the real clock: the reloaded tracker's constructor expires
    // flags against Date.now(), so a fixed past t0 becomes a time bomb.
    const t0 = Date.now();
    for (let i = 0; i <= 1001; i++) tracker.track('scraper-1', t0 + i);
    expect(tracker.isFlagged('scraper-1', t0 + 2000)).toBe(true);

    // survives restart (new instance, same state dir)
    const reloaded = new ScraperTracker(stateDir);
    expect(reloaded.isFlagged('scraper-1', t0 + 2000)).toBe(true);

    // auto-expires after 24h
    expect(reloaded.isFlagged('scraper-1', t0 + 25 * 3600 * 1000)).toBe(false);

    // manual unflag
    const tracker2 = new ScraperTracker(mkdtempSync(path.join(dir, 'c-')));
    for (let i = 0; i <= 1001; i++) tracker2.track('scraper-2', t0 + i);
    expect(tracker2.unflag('scraper-2')).toBe(true);
    expect(tracker2.isFlagged('scraper-2', t0 + 2000)).toBe(false);
  });

  test.prop([
    fc.stringMatching(/^[a-z0-9.:]{1,40}$/),
    fc.option(fc.string({ maxLength: 200 }), { nil: undefined }),
  ])('clientId is deterministic and never throws', (ip, ua) => {
    expect(ScraperTracker.clientId(ip, ua)).toBe(ScraperTracker.clientId(ip, ua));
  });
});
