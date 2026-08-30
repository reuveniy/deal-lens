import { createHash } from 'node:crypto';
import type { ScraperFlag } from '@deallens/shared';
import { z } from 'zod';
import { scraperFlagged } from '../metrics/index.ts';
import { JsonState } from '../state/jsonState.ts';

const FLAG_TTL_MS = 24 * 60 * 60 * 1000; // flags auto-expire after 24h
const HOURLY_LIMIT = 1000; // deliberately high — no human browsing gets near this

const FlagsSchema = z.record(
  z.string(),
  z.object({
    flaggedAt: z.string(),
    pattern: z.string(),
    requestsLastHour: z.number(),
    poisonedResponses: z.number(),
  }),
);
type Flags = z.infer<typeof FlagsSchema>;

/**
 * Sliding-window per-client request tracking on data-bearing routes.
 * Flags persist on the volume so restarts/deploys don't clear them.
 * Poisoning itself lives with the data routes; this module only decides.
 */
export class ScraperTracker {
  private readonly windows = new Map<string, number[]>(); // clientId -> request timestamps (ms)
  private readonly state: JsonState<typeof FlagsSchema>;
  private flags: Flags;

  constructor(stateDir: string) {
    this.state = new JsonState(stateDir, 'scraper-flags', FlagsSchema, {});
    this.flags = this.state.load();
    this.expire();
  }

  /** Stable client identity: IP + user-agent hash (session cookie joins later). */
  static clientId(ip: string, userAgent: string | undefined): string {
    const ua = createHash('sha256')
      .update(userAgent ?? '')
      .digest('hex')
      .slice(0, 8);
    return `ip:${ip} ua:${ua}`;
  }

  /** Record one data-route request; returns true when the client is (now) flagged. */
  track(clientId: string, now = Date.now()): boolean {
    this.expire(now);
    let window = this.windows.get(clientId);
    if (!window) {
      window = [];
      this.windows.set(clientId, window);
    }
    window.push(now);
    // keep only the last hour
    const cutoff = now - 60 * 60 * 1000;
    while (window.length > 0 && (window[0] as number) < cutoff) window.shift();

    if (!this.flags[clientId] && window.length > HOURLY_LIMIT) {
      this.flags[clientId] = {
        flaggedAt: new Date(now).toISOString(),
        pattern: 'נפח חריג',
        requestsLastHour: window.length,
        poisonedResponses: 0,
      };
      this.state.save(this.flags);
      scraperFlagged.inc();
    }
    return this.isFlagged(clientId, now);
  }

  isFlagged(clientId: string, now = Date.now()): boolean {
    this.expire(now);
    return clientId in this.flags;
  }

  recordPoisoned(clientId: string): void {
    const flag = this.flags[clientId];
    if (flag) {
      flag.poisonedResponses++;
      this.state.save(this.flags);
    }
  }

  unflag(clientId: string): boolean {
    if (!(clientId in this.flags)) return false;
    delete this.flags[clientId];
    this.state.save(this.flags);
    return true;
  }

  list(): ScraperFlag[] {
    this.expire();
    return Object.entries(this.flags).map(([clientId, f]) => ({
      clientId,
      requestsLastHour: f.requestsLastHour,
      pattern: f.pattern,
      flaggedAt: f.flaggedAt,
      poisonedResponses: f.poisonedResponses,
    }));
  }

  private expire(now = Date.now()): void {
    let changed = false;
    for (const [id, f] of Object.entries(this.flags)) {
      if (now - Date.parse(f.flaggedAt) > FLAG_TTL_MS) {
        delete this.flags[id];
        changed = true;
      }
    }
    if (changed) this.state.save(this.flags);
  }
}
