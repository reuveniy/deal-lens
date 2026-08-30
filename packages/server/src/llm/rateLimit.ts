/**
 * Global token bucket for model calls (spec §6 abuse/budget protection).
 * Sized for the daily call target with a burst allowance: refills at
 * TARGET_PER_DAY spread evenly over the day, holds at most BURST tokens.
 * When empty, callers get null and the deterministic fallbacks take over —
 * the site keeps answering, just without the model.
 *
 * Cache hits never consume a token (they cost nothing), so the bucket meters
 * actual provider traffic.
 */
export class LlmRateLimiter {
  private tokens: number;
  private lastRefill: number;

  constructor(
    private readonly targetPerDay = 10_000,
    private readonly burst = 100,
    private readonly now: () => number = Date.now,
  ) {
    this.tokens = burst;
    this.lastRefill = now();
  }

  /** Tokens refilled per millisecond. */
  private get ratePerMs(): number {
    return this.targetPerDay / (24 * 3600 * 1000);
  }

  private refill(): void {
    const t = this.now();
    const elapsed = Math.max(0, t - this.lastRefill);
    this.tokens = Math.min(this.burst, this.tokens + elapsed * this.ratePerMs);
    this.lastRefill = t;
  }

  /** Take one token if available; false means the call must not go out. */
  tryTake(): boolean {
    this.refill();
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }

  /** Whole tokens currently available (admin visibility). */
  available(): number {
    this.refill();
    return Math.floor(this.tokens);
  }
}
