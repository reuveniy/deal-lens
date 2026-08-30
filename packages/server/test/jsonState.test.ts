import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fc, test } from '@fast-check/vitest';
import { afterAll, describe, expect } from 'vitest';
import { z } from 'zod';
import { JsonState } from '../src/state/jsonState.ts';

const dir = mkdtempSync(path.join(tmpdir(), 'deallens-state-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const schema = z.object({
  items: z.array(z.string()),
  count: z.number(),
});
const DEFAULT = { items: [], count: 0 };

describe('JsonState', () => {
  test.prop([fc.array(fc.string({ maxLength: 40 }), { maxLength: 30 }), fc.integer()])(
    'save → load round-trips any valid value',
    (items, count) => {
      const state = new JsonState(dir, `rt-${Math.random()}`, schema, DEFAULT);
      state.save({ items, count });
      expect(state.load()).toEqual({ items, count });
    },
  );

  test.prop([fc.string({ maxLength: 200 })])(
    'a corrupt file falls back to the default instead of crashing',
    (garbage) => {
      const name = `corrupt-${Math.random()}`;
      writeFileSync(path.join(dir, `${name}.json`), garbage);
      const state = new JsonState(dir, name, schema, DEFAULT);
      expect(state.load()).toEqual(DEFAULT);
    },
  );

  test('writes are atomic — the file on disk is always valid JSON', () => {
    const state = new JsonState(dir, 'atomic', schema, DEFAULT);
    for (let i = 0; i < 50; i++) {
      state.save({ items: [`item-${i}`], count: i });
      const onDisk = JSON.parse(readFileSync(path.join(dir, 'atomic.json'), 'utf8'));
      expect(schema.safeParse(onDisk).success).toBe(true);
    }
  });
});
