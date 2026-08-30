import { test } from '@fast-check/vitest';
import fc from 'fast-check';
import { describe, expect } from 'vitest';
import { LlmRateLimiter } from '../src/llm/rateLimit.ts';

const DAY_MS = 24 * 3600 * 1000;

describe('LlmRateLimiter', () => {
  test.prop([fc.array(fc.integer({ min: 0, max: 60_000 }), { maxLength: 500 })])(
    'grants never exceed burst + refilled tokens for any call timing',
    (gaps) => {
      let clock = 0;
      const limiter = new LlmRateLimiter(10_000, 100, () => clock);
      let granted = 0;
      for (const gap of gaps) {
        clock += gap;
        if (limiter.tryTake()) granted++;
      }
      const elapsed = gaps.reduce((a, b) => a + b, 0);
      expect(granted).toBeLessThanOrEqual(100 + Math.ceil((elapsed * 10_000) / DAY_MS));
    },
  );

  test.prop([fc.integer({ min: 1, max: 1000 })])(
    'a cold burst allows exactly the bucket capacity',
    (attempts) => {
      const limiter = new LlmRateLimiter(10_000, 100, () => 0);
      let granted = 0;
      for (let i = 0; i < attempts; i++) if (limiter.tryTake()) granted++;
      expect(granted).toBe(Math.min(attempts, 100));
    },
  );

  test.prop([fc.integer({ min: 1, max: 30 })])(
    'over d full days the sustained rate is the daily target',
    (days) => {
      let clock = 0;
      const limiter = new LlmRateLimiter(10_000, 100, () => clock);
      // drain the burst first
      while (limiter.tryTake()) {}
      let granted = 0;
      // poll well above the refill rate: every 4s for d days
      const step = 4000;
      for (let t = 0; t < days * DAY_MS; t += step) {
        clock += step;
        if (limiter.tryTake()) granted++;
      }
      const target = days * 10_000;
      expect(granted).toBeGreaterThanOrEqual(target * 0.99);
      expect(granted).toBeLessThanOrEqual(target + 100);
    },
  );

  test.prop([fc.integer({ min: 0, max: 10 * DAY_MS })])(
    'available() never exceeds the burst capacity',
    (idleMs) => {
      let clock = 0;
      const limiter = new LlmRateLimiter(10_000, 100, () => clock);
      clock += idleMs;
      expect(limiter.available()).toBeLessThanOrEqual(100);
      expect(limiter.available()).toBeGreaterThanOrEqual(0);
    },
  );
});
