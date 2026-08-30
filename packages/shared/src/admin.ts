import { z } from 'zod';

// Contracts for the /api/admin/* endpoints. The server validates responses it
// builds and requests it receives against these; the web client reuses the types.

export const SourceIdSchema = z.enum(['deals', 'settlements', 'population', 'madlan']);
export type SourceId = z.infer<typeof SourceIdSchema>;

export const SourceInfoSchema = z.object({
  id: SourceIdSchema,
  label: z.string(),
  rows: z.number().int().nonnegative(),
  files: z.number().int().nonnegative(),
  fetchedAt: z.string().nullable(), // ISO time of newest underlying file
  // false = a fixed input (e.g. the challenge sample) with nothing to fetch
  updatable: z.boolean(),
});
export type SourceInfo = z.infer<typeof SourceInfoSchema>;

export const RecomputeStatusSchema = z.object({
  state: z.enum(['idle', 'running', 'ok', 'failed']),
  // while running: first the raw download(s), then — only after they complete —
  // the in-memory recompute (transform + atomic swap)
  phase: z.enum(['downloading', 'recomputing']).nullable(),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
  error: z.string().nullable(),
  trigger: z.string().nullable(), // which source triggered it
});
export type RecomputeStatus = z.infer<typeof RecomputeStatusSchema>;

export const StoreInfoSchema = z.object({
  dealsLoaded: z.number().int().nonnegative(),
  cities: z.array(z.string()),
  swappedAt: z.string().nullable(),
});
export type StoreInfo = z.infer<typeof StoreInfoSchema>;

// Anomaly explainer (#5): each data-quality anomaly TYPE the auditor flags gets a
// deterministic, templated classification — no LLM. The class of a known rule is
// fixed, so it is a static mapping (see server anomalyExplainer.ts), never a token
// spend. 'error' = a defect the pipeline already resolves; 'plausible_edge_case' =
// a real-world value the source legitimately carries; 'needs_human' = ambiguous,
// a person should look.
export const AnomalyClassificationSchema = z.enum(['error', 'plausible_edge_case', 'needs_human']);
export type AnomalyClassification = z.infer<typeof AnomalyClassificationSchema>;

export const DataQualityItemSchema = z.object({
  id: z.string(),
  label: z.string(),
  count: z.number().int().positive(), // only non-zero anomalies are reported
  // anomaly-explainer verdict for this anomaly type (deterministic, §admin #5)
  classification: AnomalyClassificationSchema,
  // short Hebrew rationale + suggested handling; the UI localizes via i18n and
  // falls back to this canonical string (matches the label-fallback pattern)
  reasoning: z.string(),
});
export type DataQualityItem = z.infer<typeof DataQualityItemSchema>;

export const OverviewSchema = z.object({
  store: StoreInfoSchema,
  /** anomalies found in the raw madlan sample (pre-cleaning); non-zero only */
  madlanQuality: z.array(DataQualityItemSchema),
  recompute: RecomputeStatusSchema,
  sources: z.array(SourceInfoSchema),
  requestsToday: z.number().int().nonnegative(),
  llm: z.object({
    provider: z.string().nullable(),
    keyLast4: z.string().nullable(),
    validatedAt: z.string().nullable(),
    costTodayUsd: z.number().nonnegative(),
    /** model calls actually made (excludes cache hits and rate-limited skips) */
    calls: z.number().int().nonnegative(),
    tokensIn: z.number().int().nonnegative(),
    tokensOut: z.number().int().nonnegative(),
    /** whole tokens left in the burst bucket (cap 100, refills at 10k/day) */
    burstAvailable: z.number().int().nonnegative(),
  }),
  scraperFlags: z.number().int().nonnegative(),
});
export type Overview = z.infer<typeof OverviewSchema>;

export const ScraperFlagSchema = z.object({
  clientId: z.string(),
  requestsLastHour: z.number().int().nonnegative(),
  pattern: z.string(),
  flaggedAt: z.string(),
  poisonedResponses: z.number().int().nonnegative(),
});
export type ScraperFlag = z.infer<typeof ScraperFlagSchema>;

export const LlmKeyUpdateSchema = z.object({
  provider: z.enum(['anthropic', 'openai']),
  apiKey: z.string().min(8).max(400),
  // required by Anthropic identity-linked API keys (sent as anthropic-workspace-id)
  workspaceId: z.string().max(100).optional(),
});
export type LlmKeyUpdate = z.infer<typeof LlmKeyUpdateSchema>;

export const LlmKeyStatusSchema = z.object({
  provider: z.string().nullable(),
  keyLast4: z.string().nullable(),
  validatedAt: z.string().nullable(),
  valid: z.boolean().nullable(),
  // anthropic credentials come in two kinds: a platform API key (sk-ant-api…)
  // or a Claude subscription OAuth token (sk-ant-oat…, e.g. `claude setup-token`
  // under a Pro/Max plan). Detected from the key shape.
  keyKind: z.enum(['api-key', 'subscription']).nullable(),
  workspaceId: z.string().nullable(),
  // set when validation fails for a reason the user can fix
  failureReason: z.enum(['invalid', 'workspace_required']).nullable().optional(),
});
export type LlmKeyStatus = z.infer<typeof LlmKeyStatusSchema>;
