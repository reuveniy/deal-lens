import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { z } from 'zod';

/**
 * A small JSON file on the persistent volume, written atomically
 * (temp file + rename) so a crash mid-write never corrupts state.
 * Values are validated on load; an invalid/corrupt file falls back to the
 * default rather than crashing the server.
 */
export class JsonState<S extends z.ZodType> {
  private readonly file: string;

  constructor(
    stateDir: string,
    name: string,
    private readonly schema: S,
    private readonly defaultValue: z.infer<S>,
    private readonly mode: number = 0o600,
  ) {
    mkdirSync(stateDir, { recursive: true });
    this.file = path.join(stateDir, `${name}.json`);
  }

  load(): z.infer<S> {
    try {
      const raw = readFileSync(this.file, 'utf8');
      const parsed = this.schema.safeParse(JSON.parse(raw));
      if (parsed.success) return parsed.data;
    } catch {
      // missing or corrupt — fall through to default
    }
    return this.defaultValue;
  }

  save(value: z.infer<S>): void {
    const validated = this.schema.parse(value);
    const tmp = `${this.file}.tmp-${process.pid}-${Date.now()}`;
    writeFileSync(tmp, JSON.stringify(validated, null, 2), { mode: this.mode });
    renameSync(tmp, this.file);
  }
}
