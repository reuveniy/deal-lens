import type { LlmKeyStatus } from '@deallens/shared';
import { z } from 'zod';
import { JsonState } from '../state/jsonState.ts';

const KeyStateSchema = z.object({
  provider: z.enum(['anthropic', 'openai']).nullable(),
  apiKey: z.string().nullable(),
  validatedAt: z.string().nullable(),
  valid: z.boolean().nullable(),
});
type KeyState = z.infer<typeof KeyStateSchema>;

/**
 * The LLM provider credential: stored mode-600 on the volume, seeded from env
 * on first boot, rotated at runtime from /admin. The key itself never leaves
 * this module — status responses carry only provider + last-4.
 */
export class LlmKeyManager {
  private readonly state: JsonState<typeof KeyStateSchema>;
  private current: KeyState;

  constructor(stateDir: string, seed: { provider: string | null; apiKey: string | null }) {
    this.state = new JsonState(stateDir, 'llm-key', KeyStateSchema, {
      provider: null,
      apiKey: null,
      validatedAt: null,
      valid: null,
    });
    this.current = this.state.load();
    if (
      !this.current.apiKey &&
      seed.apiKey &&
      (seed.provider === 'anthropic' || seed.provider === 'openai')
    ) {
      this.current = {
        provider: seed.provider,
        apiKey: seed.apiKey,
        validatedAt: null,
        valid: null,
      };
      this.state.save(this.current);
    }
  }

  status(): LlmKeyStatus {
    return {
      provider: this.current.provider,
      keyLast4: this.current.apiKey ? this.current.apiKey.slice(-4) : null,
      validatedAt: this.current.validatedAt,
      valid: this.current.valid,
      keyKind: this.current.apiKey ? keyKind(this.current.provider, this.current.apiKey) : null,
    };
  }

  hasKey(): boolean {
    return this.current.apiKey !== null && this.current.valid !== false;
  }

  /** Validate against the provider with a minimal request, then persist + hot-swap. */
  async rotate(provider: 'anthropic' | 'openai', apiKey: string): Promise<LlmKeyStatus> {
    const valid = await validateKey(provider, apiKey);
    if (valid) {
      this.current = { provider, apiKey, validatedAt: new Date().toISOString(), valid: true };
      this.state.save(this.current);
    }
    return valid
      ? this.status()
      : {
          provider,
          keyLast4: apiKey.slice(-4),
          validatedAt: null,
          valid: false,
          keyKind: keyKind(provider, apiKey),
        };
  }

  /**
   * For the provider adapter — never expose via HTTP. `headers` carries the
   * correct auth scheme for the stored credential kind.
   */
  getKey(): { provider: string; apiKey: string; headers: Record<string, string> } | null {
    if (!this.current.provider || !this.current.apiKey) return null;
    return {
      provider: this.current.provider,
      apiKey: this.current.apiKey,
      headers: anthropicOrOpenAiHeaders(this.current.provider, this.current.apiKey),
    };
  }
}

/**
 * Anthropic accepts two credential kinds:
 *  - platform API keys (sk-ant-api…) via the x-api-key header
 *  - Claude subscription OAuth tokens (sk-ant-oat…, e.g. from `claude setup-token`
 *    on a Pro/Max plan) via Authorization: Bearer + the oauth beta header.
 * Subscription tokens bill against the user's own plan limits — suitable for
 * development/demo use by the account owner, not for scaled production traffic.
 */
function keyKind(provider: string | null, apiKey: string): 'api-key' | 'subscription' {
  return provider === 'anthropic' && apiKey.startsWith('sk-ant-oat') ? 'subscription' : 'api-key';
}

function anthropicOrOpenAiHeaders(provider: string, apiKey: string): Record<string, string> {
  if (provider !== 'anthropic') return { Authorization: `Bearer ${apiKey}` };
  if (keyKind(provider, apiKey) === 'subscription') {
    return {
      Authorization: `Bearer ${apiKey}`,
      'anthropic-beta': 'oauth-2025-04-20',
      'anthropic-version': '2023-06-01',
    };
  }
  return { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' };
}

/** Cheapest possible live validation call per provider (a model-list GET). */
async function validateKey(provider: 'anthropic' | 'openai', apiKey: string): Promise<boolean> {
  const url =
    provider === 'anthropic'
      ? 'https://api.anthropic.com/v1/models?limit=1'
      : 'https://api.openai.com/v1/models';
  try {
    const res = await fetch(url, {
      headers: anthropicOrOpenAiHeaders(provider, apiKey),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
