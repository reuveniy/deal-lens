import client from 'prom-client';

export const registry = new client.Registry();
client.collectDefaultMetrics({ register: registry });

export const httpRequests = new client.Counter({
  name: 'http_requests_total',
  help: 'HTTP requests by route class and status',
  labelNames: ['route', 'method', 'status'] as const,
  registers: [registry],
});

export const httpDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Request duration by route class',
  labelNames: ['route'] as const,
  buckets: [0.005, 0.02, 0.05, 0.1, 0.3, 1, 4, 10, 30],
  registers: [registry],
});

export const dealsLoaded = new client.Gauge({
  name: 'deals_loaded',
  help: 'Deals currently in the in-memory store',
  registers: [registry],
});

export const storeSwapTimestamp = new client.Gauge({
  name: 'store_swap_timestamp',
  help: 'Unix time of the last successful store swap',
  registers: [registry],
});

export const recomputeRuns = new client.Counter({
  name: 'recompute_runs_total',
  help: 'Dataset recompute runs by outcome',
  labelNames: ['outcome'] as const,
  registers: [registry],
});

export const llmCostUsd = new client.Counter({
  name: 'llm_cost_usd_total',
  help: 'Accumulated LLM spend (USD)',
  labelNames: ['provider'] as const,
  registers: [registry],
});

export const scraperFlagged = new client.Counter({
  name: 'scraper_flagged_total',
  help: 'Clients flagged by the anti-scraping module',
  registers: [registry],
});

export const scraperPoisoned = new client.Counter({
  name: 'scraper_poisoned_responses_total',
  help: 'Responses served with fake data to flagged clients',
  registers: [registry],
});

export const llmRequests = new client.Counter({
  name: 'llm_requests_total',
  help: 'LLM calls by pipeline stage and outcome',
  labelNames: ['stage', 'outcome'] as const,
  registers: [registry],
});

export const llmTokens = new client.Counter({
  name: 'llm_tokens_total',
  help: 'LLM tokens by provider and direction (in/out)',
  labelNames: ['provider', 'direction'] as const,
  registers: [registry],
});

export const llmCacheEvents = new client.Counter({
  name: 'llm_cache_events_total',
  help: 'Ask-response cache hits and misses',
  labelNames: ['event'] as const,
  registers: [registry],
});
