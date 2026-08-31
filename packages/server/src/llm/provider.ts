import Anthropic from '@anthropic-ai/sdk';
import {
  type CompsAttributes,
  CompsAttributesSchema,
  type QueryResult,
  type QuerySpec,
  QuerySpecSchema,
} from '@deallens/shared';
import { llmCostUsd, llmRequests, llmTokens } from '../metrics/index.ts';
import type { LlmKeyManager } from './keys.ts';
import { LlmRateLimiter } from './rateLimit.ts';

/**
 * The spine's LLM side. Two calls only:
 *  - compile: free text (any language) -> QuerySpec (strict JSON, zod-validated,
 *    one retry carrying the validation error)
 *  - narrate: QueryResult -> short Hebrew narration, post-checked so every
 *    number it states exists in the result (grounding, spec §3/§6)
 * Provider + credential come from the admin-managed key store; models are
 * env-overridable (spec fast tier: Haiku-class).
 */

const FAST_MODEL = {
  anthropic: process.env.LLM_FAST_MODEL_ANTHROPIC ?? 'claude-haiku-4-5',
  openai: process.env.LLM_FAST_MODEL_OPENAI ?? 'gpt-5-mini',
} as const;

// USD per MTok (input, output) — cost meter for the admin dashboard.
const PRICING: Record<string, [number, number]> = {
  'claude-haiku-4-5': [1, 5],
  'gpt-5-mini': [0.25, 2],
};

export interface CompileContext {
  cities: string[];
  propertyTypes: string[];
  conditions: string[];
}

interface LlmTurn {
  system: string;
  user: string;
  maxTokens: number;
}

export class LlmSpine {
  readonly limiter: LlmRateLimiter;

  constructor(
    private readonly keys: LlmKeyManager,
    limiter?: LlmRateLimiter,
  ) {
    this.limiter = limiter ?? new LlmRateLimiter();
  }

  available(): boolean {
    return this.keys.hasKey();
  }

  async compile(question: string, context: CompileContext): Promise<QuerySpec | null> {
    const system = [
      'You compile a real-estate question (any language) into a JSON filter for closed-deal data in Israel.',
      'Respond with ONLY a JSON object — no prose, no markdown fences.',
      'Allowed keys (all optional): city, neighborhood, property_type, rooms_min, rooms_max, price_min, price_max, sqm_min, sqm_max, year_built_min, condition, has_safe_room, has_elevator, has_parking, has_balcony, months_back.',
      `city MUST be one of (translate/normalize the user's wording to the exact string): ${context.cities.join(' | ')}`,
      `property_type must be one of: ${context.propertyTypes.join(' | ')}.`,
      `condition must be one of: ${context.conditions.join(' | ')}.`,
      'Prices are NIS. "X מיליון" = X*1000000. ממ"ד = has_safe_room. Time phrases like "בשנה האחרונה" -> months_back: 12.',
      'Omit anything the question does not constrain. If a city is mentioned but not in the list, omit city.',
    ].join('\n');

    for (let attempt = 0; attempt < 2; attempt++) {
      const user =
        attempt === 0
          ? question
          : `${question}\n\nYour previous answer was invalid JSON for the schema. Reply again with ONLY a valid JSON object.`;
      const text = await this.call({ system, user, maxTokens: 300 }, 'compile');
      if (text === null) return null;
      const parsed = safeJson(text);
      const spec = QuerySpecSchema.safeParse(parsed);
      if (spec.success) {
        llmRequests.inc({ stage: 'compile', outcome: 'ok' });
        return spec.data;
      }
      llmRequests.inc({ stage: 'compile', outcome: 'invalid-json' });
    }
    return null;
  }

  async narrate(
    question: string,
    result: QueryResult,
    locale: 'he' | 'en' = 'he',
  ): Promise<string | null> {
    const pack = contextPack(result);
    const lang = locale === 'en' ? 'English' : 'Hebrew';
    const priceExample =
      locale === 'en' ? '3,450,000 -> 3.45 million ₪' : '3,450,000 -> 3.45 מיליון ₪';
    const system = [
      `Answer ONLY in ${lang}. Every word of your reply must be ${lang}. 1-3 sentences.`,
      'You are the answer layer of an Israeli closed-deals site.',
      'You may state ONLY numbers that literally appear in the DATA block. Never invent, derive, average or extrapolate numbers.',
      `If enoughData is false, say explicitly (in ${lang}) there is not enough data (fewer than 5 relevant deals) and state only the count.`,
      `No advice, no speculation. Format big prices in millions when natural (e.g. ${priceExample}).`,
    ].join('\n');
    const user = `שאלה: ${question}\n\nDATA:\n${JSON.stringify(pack, null, 1)}`;

    for (let attempt = 0; attempt < 2; attempt++) {
      const text = await this.call({ system, user, maxTokens: 400 }, 'narrate');
      if (text === null) return null;
      if (isGrounded(text, pack)) {
        llmRequests.inc({ stage: 'narrate', outcome: 'ok' });
        return text.trim();
      }
      llmRequests.inc({ stage: 'narrate', outcome: 'grounding-reject' });
    }
    return null; // degraded: UI falls back to the deterministic tables
  }

  /**
   * Negotiation brief (#4): a grounded, cited buyer script. Every price it names
   * must come from the provided context (the fair-deal comparison + comp deals);
   * grounding-post-checked, one retry, else null.
   */
  async generateBrief(
    context: Record<string, unknown>,
    locale: 'he' | 'en' = 'he',
  ): Promise<string | null> {
    const lang = locale === 'en' ? 'English' : 'Hebrew';
    const system = [
      `Write ONLY in ${lang}. You are a buyer's negotiation coach for Israeli real estate.`,
      'From the DATA (a fairness verdict, a suggested offer, and comparable closed deals), write a short negotiation brief:',
      'the situation in one line, then 2-4 bullet talking points a buyer can use.',
      'Do NOT add a title or heading (no "# ..." line) — start directly with the situation line; the UI supplies the title.',
      'For prices/₪-per-sqm use ONLY figures present in DATA (the asking price, comp median, suggested-offer range, or a comp deal). Cite comp deals by deal_id in parentheses.',
      'You may freely use percentages, counts and years. Never invent a price. No legal/financial advice. Be concise.',
    ].join('\n');
    const user = `DATA:\n${JSON.stringify(context, null, 1)}`;

    for (let attempt = 0; attempt < 2; attempt++) {
      const text = await this.call({ system, user, maxTokens: 600 }, 'brief');
      if (text === null) return null;
      // Brief grounding: only large numbers (prices, ≥ 1000) must exist in the
      // context — percentages, counts, bullet indices and years are free.
      if (isGroundedPrices(text, context)) {
        llmRequests.inc({ stage: 'brief', outcome: 'ok' });
        return stripLeadingHeading(text.trim());
      }
      llmRequests.inc({ stage: 'brief', outcome: 'grounding-reject' });
    }
    return null;
  }

  /**
   * Pricing memo (#8): a grounded seller-side justification whose assertiveness
   * is sized to the confidence band. Every ₪ it names must come from the AVM
   * context (estimate, band, comp deals); grounding-post-checked, one retry.
   */
  async generatePricingMemo(
    context: Record<string, unknown>,
    locale: 'he' | 'en' = 'he',
  ): Promise<string | null> {
    const lang = locale === 'en' ? 'English' : 'Hebrew';
    const system = [
      `Write ONLY in ${lang}. You are a seller's pricing analyst for Israeli real estate.`,
      'From the DATA (an AVM point estimate, a confidence band low–high, and comparable closed deals), write a short pricing memo:',
      'a one-line headline with the estimate, then 2-4 bullets justifying it from the comparable deals.',
      'Your assertiveness MUST match DATA.confidence: "tight" = state the estimate directly and confidently; "moderate" = measured, mention the range; "wide" = clearly hedged — lead with the range, stress the uncertainty and thin/scattered comps.',
      'Do NOT add a title or heading (no "# ..." line) — start directly with the headline; the UI supplies the title.',
      'For prices/₪-per-sqm use ONLY figures present in DATA (the estimate, the band low/high, the comp median, or a comp deal). Cite comp deals by deal_id in parentheses.',
      'You may freely use percentages, counts and years. Never invent a price. No financial advice. Be concise.',
    ].join('\n');
    const user = `DATA:\n${JSON.stringify(context, null, 1)}`;

    for (let attempt = 0; attempt < 2; attempt++) {
      const text = await this.call({ system, user, maxTokens: 600 }, 'pricing-memo');
      if (text === null) return null;
      if (isGroundedPrices(text, context)) {
        llmRequests.inc({ stage: 'pricing-memo', outcome: 'ok' });
        return stripLeadingHeading(text.trim());
      }
      llmRequests.inc({ stage: 'pricing-memo', outcome: 'grounding-reject' });
    }
    return null;
  }

  /**
   * Flip-screener investment thesis (#21): a grounded, cited buy-renovate-sell
   * thesis. Every price/₪-per-sqm it names must come from the provided context
   * (the undervalued deal, area medians, the ROI numbers, and comp deals);
   * grounding-post-checked, one retry, else null. Refusal on thin data is the
   * caller's job — this only runs for well-sampled opportunities.
   */
  async generateThesis(
    context: Record<string, unknown>,
    locale: 'he' | 'en' = 'he',
  ): Promise<string | null> {
    const lang = locale === 'en' ? 'English' : 'Hebrew';
    const system = [
      `Write ONLY in ${lang}. You are a real-estate investment analyst for Israeli property flips (buy-renovate-sell).`,
      'From the DATA (an undervalued closed deal, its area median ₪/sqm, an estimated post-renovation resale value, renovation and transaction costs, an estimated profit and ROI, and comparable area deals), write a short investment thesis:',
      'the opportunity in one line, then 2-4 bullet talking points — why it looks undervalued, the renovate-to-resale logic, and the main risk.',
      'Do NOT add a title or heading (no "# ..." line) — start directly with the opportunity line; the UI supplies the title.',
      'For prices/₪-per-sqm use ONLY figures present in DATA (the purchase price, ₪/sqm figures, resale/cost/profit values, or a comp deal). Cite comparable deals by deal_id in parentheses.',
      'You may freely use percentages, counts and years. Never invent a price. This is not financial advice. Be concise.',
    ].join('\n');
    const user = `DATA:\n${JSON.stringify(context, null, 1)}`;

    for (let attempt = 0; attempt < 2; attempt++) {
      const text = await this.call({ system, user, maxTokens: 600 }, 'thesis');
      if (text === null) return null;
      if (isGroundedPrices(text, context)) {
        llmRequests.inc({ stage: 'thesis', outcome: 'ok' });
        return stripLeadingHeading(text.trim());
      }
      llmRequests.inc({ stage: 'thesis', outcome: 'grounding-reject' });
    }
    return null;
  }

  /**
   * Broker comps compile (#2): a free-text property description (any language)
   * -> subject attributes (strict JSON, zod-validated, one retry). Point values
   * (a single rooms / size), not the QuerySpec ranges — comps are ranked by
   * nearness to the subject, not filtered by a band.
   */
  async compileComps(
    description: string,
    context: CompileContext,
  ): Promise<CompsAttributes | null> {
    const system = [
      'You extract the attributes of ONE subject property from a real-estate description (any language), for finding comparable closed deals in Israel.',
      'Respond with ONLY a JSON object — no prose, no markdown fences.',
      'Allowed keys (all optional): city, neighborhood, property_type, rooms, size_sqm, year_built, condition, has_safe_room, has_elevator, has_parking, has_balcony.',
      'rooms and size_sqm are single numbers describing THIS property (not ranges). size_sqm is built area in square meters.',
      `city MUST be one of (translate/normalize the user's wording to the exact string): ${context.cities.join(' | ')}`,
      `property_type must be one of: ${context.propertyTypes.join(' | ')}.`,
      `condition must be one of: ${context.conditions.join(' | ')}.`,
      'ממ"ד = has_safe_room. Omit anything the description does not state. If a city is mentioned but not in the list, omit city.',
    ].join('\n');

    for (let attempt = 0; attempt < 2; attempt++) {
      const user =
        attempt === 0
          ? description
          : `${description}\n\nYour previous answer was invalid JSON for the schema. Reply again with ONLY a valid JSON object.`;
      const text = await this.call({ system, user, maxTokens: 300 }, 'compile-comps');
      if (text === null) return null;
      const parsed = safeJson(text);
      const spec = CompsAttributesSchema.safeParse(parsed);
      if (spec.success) {
        llmRequests.inc({ stage: 'compile-comps', outcome: 'ok' });
        return spec.data;
      }
      llmRequests.inc({ stage: 'compile-comps', outcome: 'invalid-json' });
    }
    return null;
  }

  /**
   * Broker comps memo (#2): a grounded, cited appraiser-style memo. Every price
   * / ₪-per-sqm it names must come from the provided context (the subject, the
   * comp deals and their medians); price-grounding-post-checked, one retry, else
   * null. Cites each comp by deal_id.
   */
  async generateCompsMemo(
    context: Record<string, unknown>,
    locale: 'he' | 'en' = 'he',
  ): Promise<string | null> {
    const lang = locale === 'en' ? 'English' : 'Hebrew';
    const system = [
      `Write ONLY in ${lang}. You are a real-estate appraiser writing a short comparables memo for a broker in Israel.`,
      'From the DATA (the subject property, the k nearest comparable closed deals, and their median ₪/sqm and price), write:',
      'one line summarizing the subject and the value indication, then 2-4 bullets that reference specific comparable deals and how they support the estimate.',
      'Do NOT add a title or heading (no "# ..." line) — start directly with the summary line; the UI supplies the title.',
      'For prices / ₪-per-sqm use ONLY figures present in DATA (the comp median, a comp deal, or the value estimate). Cite each comparable you mention by its deal_id in parentheses.',
      'You may freely use percentages, counts and years. Never invent a price. If the comparable set is small, say the estimate is indicative. No legal/financial advice. Be concise.',
    ].join('\n');
    const user = `DATA:\n${JSON.stringify(context, null, 1)}`;

    for (let attempt = 0; attempt < 2; attempt++) {
      const text = await this.call({ system, user, maxTokens: 600 }, 'comps-memo');
      if (text === null) return null;
      if (isGroundedPrices(text, context)) {
        llmRequests.inc({ stage: 'comps-memo', outcome: 'ok' });
        return stripLeadingHeading(text.trim());
      }
      llmRequests.inc({ stage: 'comps-memo', outcome: 'grounding-reject' });
    }
    return null;
  }

  // Transparent response cache for EVERY LLM call. Keyed by the exact prompt
  // (stage + system + user + maxTokens), so identical requests never re-hit the
  // model — and because prompts embed the engine's data, a data change produces
  // a different key and auto-invalidates. Per-process (clears on restart/redeploy).
  private readonly cache = new Map<string, string>();
  private static readonly CACHE_MAX = 2000;

  private async call(turn: LlmTurn, stage: string): Promise<string | null> {
    const key = this.keys.getKey();
    if (!key) return null;
    const cacheKey = `${stage} ${turn.maxTokens} ${turn.system} ${turn.user}`;
    const cached = this.cache.get(cacheKey);
    if (cached !== undefined) {
      llmRequests.inc({ stage, outcome: 'cache-hit' });
      return cached;
    }
    // Global budget bucket (10k calls/day, burst 100): when it runs dry the
    // deterministic fallbacks answer instead — never an error to the user.
    if (!this.limiter.tryTake()) {
      llmRequests.inc({ stage, outcome: 'rate-limited' });
      return null;
    }
    try {
      const text =
        key.provider === 'anthropic'
          ? await this.callAnthropic(key, turn)
          : await this.callOpenAi(key, turn);
      if (text !== null) {
        if (this.cache.size >= LlmSpine.CACHE_MAX) this.cache.clear();
        this.cache.set(cacheKey, text);
      }
      return text;
    } catch {
      llmRequests.inc({ stage, outcome: 'provider-error' });
      return null;
    }
  }

  private async callAnthropic(
    key: { apiKey: string; headers: Record<string, string> },
    turn: LlmTurn,
  ): Promise<string | null> {
    const oauth = 'Authorization' in key.headers;
    const client = new Anthropic({
      ...(oauth ? { authToken: key.apiKey } : { apiKey: key.apiKey }),
      defaultHeaders: stripAuth(key.headers),
      timeout: 20_000,
      maxRetries: 1,
    });
    const model = FAST_MODEL.anthropic;
    const response = await client.messages.create({
      model,
      max_tokens: turn.maxTokens,
      system: turn.system,
      messages: [{ role: 'user', content: turn.user }],
    });
    meter(model, response.usage.input_tokens, response.usage.output_tokens, 'anthropic');
    const block = response.content.find((b) => b.type === 'text');
    return block && block.type === 'text' ? block.text : null;
  }

  private async callOpenAi(
    key: { apiKey: string; headers: Record<string, string> },
    turn: LlmTurn,
  ): Promise<string | null> {
    const model = FAST_MODEL.openai;
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { ...key.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        max_completion_tokens: turn.maxTokens,
        messages: [
          { role: 'system', content: turn.system },
          { role: 'user', content: turn.user },
        ],
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`openai ${res.status}`);
    const body = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    meter(model, body.usage?.prompt_tokens ?? 0, body.usage?.completion_tokens ?? 0, 'openai');
    return body.choices?.[0]?.message?.content ?? null;
  }
}

function stripAuth(headers: Record<string, string>): Record<string, string> {
  const { Authorization: _a, 'x-api-key': _k, ...rest } = headers;
  return rest;
}

function meter(model: string, inTok: number, outTok: number, provider: string): void {
  const [inPrice, outPrice] = PRICING[model] ?? [0, 0];
  llmCostUsd.inc({ provider }, (inTok * inPrice + outTok * outPrice) / 1_000_000);
  llmTokens.inc({ provider, direction: 'in' }, inTok);
  llmTokens.inc({ provider, direction: 'out' }, outTok);
}

function safeJson(text: string): unknown {
  const trimmed = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/, '');
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

/** What the narrator is allowed to talk about — nothing else exists for it. */
export function contextPack(result: QueryResult): Record<string, unknown> {
  return {
    enoughData: result.enoughData,
    count: result.aggregates.count,
    totalMatches: result.totalMatches,
    medianPrice: result.aggregates.medianPrice,
    medianPpsqm: result.aggregates.medianPpsqm,
    minPrice: result.aggregates.minPrice,
    maxPrice: result.aggregates.maxPrice,
    filters: result.spec,
    sampleDeals: result.deals.slice(0, 5).map((d) => ({
      deal_id: d.deal_id,
      city: d.city,
      neighborhood: d.neighborhood,
      rooms: d.rooms,
      size_sqm: d.size_sqm,
      deal_date: d.deal_date,
      price_nis: d.price_nis,
    })),
  };
}

/**
 * Drop a single leading markdown heading line (e.g. "# NEGOTIATION BRIEF") so a
 * model-added title doesn't duplicate the section title the UI already renders.
 */
export function stripLeadingHeading(text: string): string {
  return text.replace(/^\s*#{1,6}\s+.*(?:\r?\n)+/, '');
}

/**
 * Grounding post-check: every number in the narration must appear in the
 * context pack (allowing thousand separators and million-shorthand).
 */
/**
 * Looser grounding for free-form text (e.g. the negotiation brief): only large
 * numbers (>= 1000 — i.e. prices / ₪-per-sqm) must appear in the context.
 * Percentages, counts, years and bullet indices are allowed freely.
 */
export function isGroundedPrices(text: string, pack: Record<string, unknown>): boolean {
  const allowed = new Set<string>();
  const walk = (v: unknown): void => {
    if (typeof v === 'number') {
      allowed.add(String(Math.round(v)));
      allowed.add(String(v));
    } else if (typeof v === 'string') {
      for (const m of v.match(/\d+(?:\.\d+)?/g) ?? []) allowed.add(m);
    } else if (Array.isArray(v)) for (const x of v) walk(x);
    else if (v && typeof v === 'object') for (const x of Object.values(v)) walk(x);
  };
  walk(pack);
  const stated = text.replace(/[\u200e\u200f,]/g, '').match(/\d+(?:\.\d+)?/g) ?? [];
  for (const n of stated) {
    const num = Number(n);
    if (num < 1000) continue; // small numbers are free
    // allow the raw token, the rounded value, and million shorthand (3.45 -> 3450000)
    if (allowed.has(n) || allowed.has(String(Math.round(num)))) continue;
    const asMillions = String(Math.round(num * 1_000_000));
    if (num < 100 && allowed.has(asMillions)) continue;
    return false;
  }
  return true;
}

export function isGrounded(narration: string, pack: Record<string, unknown>): boolean {
  const allowed = new Set<string>();
  const addNumber = (n: number): void => {
    if (!Number.isFinite(n)) return;
    allowed.add(String(n));
    allowed.add(String(Math.round(n)));
    // million shorthand with up to 2 decimals, trailing zeros trimmed
    for (const digits of [0, 1, 2]) {
      const m = (n / 1_000_000).toFixed(digits);
      allowed.add(m.replace(/\.0+$/, ''));
      allowed.add(m);
    }
    // thousands shorthand (47,900 -> 47.9)
    for (const digits of [0, 1]) {
      const k = (n / 1000).toFixed(digits);
      allowed.add(k.replace(/\.0+$/, ''));
      allowed.add(k);
    }
  };
  const walk = (v: unknown): void => {
    if (typeof v === 'number') addNumber(v);
    else if (typeof v === 'string') {
      for (const m of v.match(/\d+(?:\.\d+)?/g) ?? []) allowed.add(m);
    } else if (Array.isArray(v)) for (const x of v) walk(x);
    else if (v && typeof v === 'object') for (const x of Object.values(v)) walk(x);
  };
  walk(pack);

  const stated = narration.replace(/[‎‏,]/g, '').match(/\d+(?:\.\d+)?/g) ?? [];
  return stated.every((n) => allowed.has(n) || allowed.has(String(Number(n))));
}
