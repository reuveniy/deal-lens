import { z } from 'zod';
import { JsonState } from '../state/jsonState.ts';

const GoogleStateSchema = z.object({
  clientId: z.string().nullable(),
  clientSecret: z.string().nullable(),
  updatedAt: z.string().nullable(),
});
type GoogleState = z.infer<typeof GoogleStateSchema>;

export interface GoogleConfigStatus {
  configured: boolean;
  clientIdLast4: string | null;
  hasSecret: boolean;
  updatedAt: string | null;
  source: 'admin' | 'env' | 'none';
}

/**
 * Google OIDC credentials (client id + secret): stored mode-600 on the volume,
 * seeded from env on first boot, and settable at runtime from /admin. The secret
 * never leaves this module — status responses carry only the client-id last-4.
 * Mirrors LlmKeyManager (spec §6 Runtime config).
 */
export class GoogleConfigManager {
  private readonly state: JsonState<typeof GoogleStateSchema>;
  private current: GoogleState;
  private readonly envSeed: { clientId: string | null; clientSecret: string | null };

  constructor(stateDir: string, seed: { clientId: string | null; clientSecret: string | null }) {
    this.envSeed = seed;
    this.state = new JsonState(stateDir, 'google-oauth', GoogleStateSchema, {
      clientId: null,
      clientSecret: null,
      updatedAt: null,
    });
    this.current = this.state.load();
    // Seed from env only if nothing has been set from /admin yet.
    if (
      !this.current.clientId &&
      !this.current.clientSecret &&
      (seed.clientId || seed.clientSecret)
    ) {
      this.current = {
        clientId: seed.clientId,
        clientSecret: seed.clientSecret,
        updatedAt: null,
      };
      this.state.save(this.current);
    }
  }

  configured(): boolean {
    return Boolean(this.current.clientId && this.current.clientSecret);
  }

  clientId(): string | null {
    return this.current.clientId;
  }

  clientSecret(): string | null {
    return this.current.clientSecret;
  }

  status(): GoogleConfigStatus {
    const fromEnv =
      this.current.updatedAt === null &&
      (this.envSeed.clientId !== null || this.envSeed.clientSecret !== null) &&
      this.current.clientId === this.envSeed.clientId;
    return {
      configured: this.configured(),
      clientIdLast4: this.current.clientId ? this.current.clientId.slice(-4) : null,
      hasSecret: this.current.clientSecret !== null,
      updatedAt: this.current.updatedAt,
      source: this.configured() ? (fromEnv ? 'env' : 'admin') : 'none',
    };
  }

  /** Persist new credentials set from /admin. */
  set(clientId: string, clientSecret: string): GoogleConfigStatus {
    this.current = {
      clientId: clientId.trim(),
      clientSecret: clientSecret.trim(),
      updatedAt: new Date().toISOString(),
    };
    this.state.save(this.current);
    return this.status();
  }

  /** Clear the stored credentials (disables Google sign-in). */
  clear(): GoogleConfigStatus {
    this.current = { clientId: null, clientSecret: null, updatedAt: new Date().toISOString() };
    this.state.save(this.current);
    return this.status();
  }
}
