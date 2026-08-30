# CLAUDE.md — Project Spec

Working title: **DealLens** (name TBD). A Hebrew-first, RTL real-estate intelligence
site built on Israeli closed-deal data, with dedicated sections for buyers, sellers,
brokers, and system admins. Built for the Madlan senior tech-lead challenge
(`madlan_tech_lead_challenge.md`) but specced as a full product with a phased MVP.

Status: **development**. Spec + UX prototype done; the admin interface is the first built vertical (monorepo scaffold, server engine, /admin UI). This file remains the binding spec.

## 1. Hard constraints (from the challenge — non-negotiable)

> **Normative reference**: `madlan_tech_lead_challenge.md` is part of this spec.
> Read it before making product or architecture decisions; where this file and the
> challenge brief conflict, the brief wins. The summary below is for quick recall —
> the brief also defines the evaluation session (demo / architecture / teach-it /
> Q&A), which Phase 1 must be able to serve.

1. Live and public URL (not localhost).
2. Hebrew, RTL — the product's native condition.
3. The LLM does real work (not a summary wrapper).
4. Design for 10,000 requests/day on a personal budget; know the cost.
5. Never state things the data doesn't support.
6. Survive the model being slow, wrong, or unavailable.
7. Built with AI assistance, with a short work log kept (including at least one
   caught bad answer) — lives in `docs/ai-work-log.md` (challenge deliverable;
   deliberate exception to the no-AI-mentions rule, required by the brief).

Time budget for Phase 1: ~5 focused hours.

## 2. Locked product decisions

- **Scope**: full 4-section vision specced; Phase 1 is the challenge deliverable.
- **Data**: madlan challenge CSV (520 clean deals) + our nadlan.gov.il captures
  (~2,500 real deals incl. prior-sale histories) + data.gov.il settlements/population.
- **Access**: public site, persona switcher in the header — the core product is
  usable with no account. **Google sign-in (OAuth/OIDC) is the only login**, and
  unlocks the free "premium" tier (§4a): saved state, exports, alerts, higher
  quotas. No passwords, no other providers. `/admin` is an unlisted route gated by
  Google login + an email allowlist (env-configured; replaces the shared-secret
  plan). Paid billing: out of scope until Phase 3 — premium = signed-in, for now.
- **Deploy**: docker-compose stack on a DigitalOcean droplet ($6–12/mo): the Node
  app container (one process serves everything user-facing), Caddy for TLS, and a
  Prometheus scraper container (§6 Observability).
- **LLM**: provider-agnostic adapter; two logical tiers ("fast" for high-volume
  compile/verdict calls, "quality" for long-form generation). Cost model carries
  Anthropic and OpenAI side by side; the provider is chosen at deploy time by env var.
- **UI**: React + Storybook, both served from the same host/port as the API
  (hard project rule — no separate Storybook port). Hebrew-first and RTL-native,
  with 7 UI locales (he/en/ar/zh/hi/es/fr — see §8 i18n); code/docs in English.

## 3. The shared spine (one architecture, every feature)

All LLM features follow one pattern (idea #1 in `PRODUCT_IDEAS.md`):

```
user input (Hebrew, free text or form)
  → LLM "fast" tier compiles it into a typed QuerySpec (JSON, schema-validated)
  → deterministic engine executes it on the in-memory deal store (filters, aggregates, comps, AVM)
  → LLM narrates ONLY the returned rows/numbers, citing deal_ids
  → UI renders narration + the actual data table (the ground truth is always visible)
```

The model never computes numbers and never sees data it didn't get back from the
engine. Every generated claim links to deal IDs. "Not enough data to say" (n<5 cells)
is a first-class, visible response, not a failure.

## 4. Site map

Header: logo · persona nav (קונים | מוכרים | מתווכים | יזמים | יועצי משכנתאות) ·
company nav (מוצרים | מי אנחנו | צור קשר) · language switcher · persona-aware
search box.
IDs (#n) reference `PRODUCT_IDEAS.md` §4; "P1" marks Phase 1 flagships.

### Company shell (SSG, all 7 locales)
A legit-company web presence around the product sections. All copy lives in
`content/site-copy.md` (the authored master, Hebrew + English; other locales
translated at build) — components render content, never hardcode it.
- **/ (home)**: hero + value proposition, one card per persona funneling to
  /buy · /sell · /brokers, live "market pulse" strip (deals indexed, cities
  covered, last data refresh — real numbers from the store), trust section
  (grounded-answers promise: every number links to real deals).
- **/products**: the product catalog — one section per persona product suite +
  the broker API; each with a short pitch, feature list, and CTA into the app.
- **/about (מי אנחנו)**: mission, the story, how the data works (sources,
  tax-authority grounding, what we will/won't claim), team.
- **/contact (צור קשר)**: contact form (writes to a JSON inbox on the volume +
  admin view; no email backend in Phase 1), email placeholder, Tel Aviv, Israel.
- **Footer/legal**: terms of use, privacy policy (no third-party trackers — easy
  to write honestly), **accessibility statement (הצהרת נגישות — required for
  Israeli sites, and we actually meet it: axe-gated CI)**, data-sources credit
  (רשות המסים via nadlan.gov.il, data.gov.il), © year.
Brand: working title **DealLens / דיל־לנס** everywhere via a single brand token —
renaming later is one commit (open question §9.1).

### /buy — קונים
- **P1 · Ask-the-deals (#1)**: free-Hebrew questions over the deal DB via the spine.
- **P1 · Neighborhood one-pagers (#6)**: pre-generated market brief per
  (city, neighborhood) — stats, trends, price bands; ~40 pages, fully cached.
- **Mortgage advisor (§5 of ideas file)**: net income + cash → affordable deals,
  using BoI rules (75/70/50 LTV, PTI ≤40% practical) + the location/land-status
  financing layer (bank × area matrix). Flags "in אורנית your budget drops to X".
- Requirement translator (#3), negotiation brief (#4), reality check (#7),
  fair-deal verdicts (#11), ממ"ד premium explorer (#14), comparison duel (#16),
  budget simulator chat (#17), market tutor (#19).

### /sell — מוכרים
- **P1 · Pricing memo (#8)**: attribute form → AVM estimate + confidence band
  (`avm.ts` exists) → LLM-written justification memo whose assertiveness is sized
  to the band width.
- Yearly retrospective (#9, static/cached), renovation arbitrage (#13),
  urban-renewal candidacy (#15).

### /brokers — מתווכים
- **P1 · Comps report (#2)**: plain-Hebrew property description → LLM extracts
  attributes → k-nearest closed comps → appraiser-style memo citing each deal.
- Truth-constrained listing writer (#10), standing deal alerts (#18),
  copilot API endpoint (#20, JSON in/out — the B2B surface).

### /invest — יזמים (professional buy/flip/sell entrepreneurs)
- Flip screener (#21): ROI-scored buy-renovate-sell opportunities with cited,
  refuse-when-thin investment theses. (Phase 2)
- Equity radar (#22): acquisition leads from prior-sale histories — long-held,
  high-equity assets overlaid with urban-renewal candidacy. (Phase 3)
- Portfolio & exit timing (#23): held assets re-valued each data refresh, with
  grounded hold/sell memos. (Phase 3)

### /advisors — יועצי משכנתאות (mortgage advisors)
- Client affordability workbench (#24): multi-client dashboard over the mortgage
  engine, per-client exportable reports. (Phase 2)
- Bank-policy matrix, crowd-maintained (#25): the bank×area LTV dataset advisors
  consume and update — the data flywheel. (Phase 3)
- Qualified-lead feed (#26): opt-in, financing-scored buyer leads. (Phase 3)
- Refinancing radar (#27): deal dates × BoI rate history → ranked refinance
  outreach list with estimated monthly savings, refreshed on every rate change.
  Needs one new data source: BoI interest-rate series (small, public). (Phase 2)

### Cross-cutting UI pattern: map + heatmap views
Wherever results have a geographic dimension (buyer search, flip screener, equity
radar, refinancing radar, advisors' area analysis), offer a **map view** (deals as
pins, synced with the result list) and a **heatmap view** (₪/מ"ר or
opportunity-score choropleth by neighborhood/city). Data reality staged honestly:
- Phase 1: area-level choropleth + stylized street-grid maps — deal records carry
  street names but no coordinates; neighborhood/city boundaries come from public
  GeoJSON sources.
- Phase 2: real street-level pin geocoding (gov street registry / OSM), real
  basemap tiles (self-hosted or static — the CSP/no-egress and cost rules apply).

### §4a Premium tier (Google sign-in)

Principle: **the grounded answer is always free** — signing in never changes what
the data says, only what you can keep, export, and how much. Anonymous users get
daily quotas on LLM routes (generous; ties into §6 budget protection); signed-in
users get higher quotas plus:

- **Buyers premium**: saved searches + email deal alerts when matching deals
  arrive; neighborhood watchlist with a monthly digest; full mortgage-advisor
  report (bank×area matrix + PDF export; free tier shows the budget number);
  negotiation-brief PDF export; saved budget-simulator scenarios.
- **Sellers premium**: full pricing-memo PDF with the comparables annex (free
  tier shows estimate + confidence band on screen); re-valuation tracking — an
  alert when a data refresh moves your estimate beyond a threshold; renovation-ROI
  deep report.
- **Brokers premium**: comps-report PDF export with the broker's own
  name/logo; standing client-requirement alerts (#18); 10× report quota; API key
  self-service (trial tier of #20, Phase 3).
- **Yazamim premium**: saved screener filters + new-opportunity alerts; portfolio
  tracking (#23); equity-radar lead exports.
- **Advisors premium**: the client workbench itself (inherently account-bound);
  matrix update rights (#25); lead-feed subscription (#26).
- Email delivery (alerts/digests) via a transactional provider (Resend or plain
  SMTP), Phase 2 — the contact-form "no email backend" note stands for Phase 1.
- A minimal **profile page**: shows stored data, manages saved items and alert
  subscriptions, and offers one-click account deletion (the privacy policy
  promises it, so it ships with login, not later).

### /admin — system admin (unlisted)
- **P1 · Data-quality auditor (#12)**: rule-engine flags (dup IDs, ₪0 prices,
  floor>total_floors, ppsqm contradictions) → LLM classifies each as
  error / plausible edge case / needs-human, with reasoning.
- Anomaly explainer (#5), dataset ops: coverage dashboard (settlements fetched
  vs. population ranking), run/monitor the fetch→convert pipeline, LLM usage &
  cost meter (tokens/day per feature vs. budget).
- **Source dataset management**: admin can update each source dataset
  independently — deals (run/refresh nadlan.gov.il fetches), the settlements
  list, the settlement-population dataset, yeshuvim, and future sources (BoI
  rates, GeoJSON boundaries). Updating **any** source triggers a full pipeline
  recompute (convert → clean → derived stats/rollups/SSG pages) and an atomic
  reload into the in-memory store; per-source rows show version/fetched-at/row
  count and last-recompute status. A failed recompute keeps serving the previous
  store — swap only on success.
- **LLM credentials management**: admin can set/rotate the LLM provider token
  (Claude API key, or the active provider's) from the admin UI at runtime — paste a
  new key, the server validates it with a one-token test call, hot-swaps the adapter
  without restart, and persists it outside the image (see §6 Runtime config). The UI
  shows only key status (provider, last-4, last validated, quota errors), never the
  key itself. With no/invalid key, the site runs in deterministic mode (§6 ladder).

## 5. Phasing

- **Phase 1 (challenge, ~5h)**: the spine + the four P1 flagships + persona shell +
  deploy + `docs/ai-work-log.md`. Cut list documented in the README.
- **Phase 2**: mortgage advisor, fair-deal verdicts, negotiation brief, pricing
  extras (#13, #15), listing writer, anomaly explainer.
- **Phase 3**: broker API (#20) with keys/quotas, standing alerts (#18),
  conversational multi-turn features (#17, #19), nadlan.gov.il auto-refresh jobs.

## 6. Architecture

### Runtime
- **One Node/TypeScript server — Fastify** — as the `app` container: serves the
  built React SPA, `/storybook`, `/api/*` (REST, zod-validated on both ends — the
  same style the public broker API #20 will use), and static pre-generated pages;
  exposes `/metrics` on an internal-only port (§ Observability).
- **Rendering split**: content pages (neighborhood one-pagers, yearly
  retrospective) are **SSG static HTML**, regenerated at build and on data swap —
  fast, SEO-able, and LLM-outage-proof by construction. Interactive tools
  (ask-the-deals, memos, comps, admin) are the React SPA, which fetches via
  **TanStack Query** (stale-while-error keeps last good data visible in degraded
  mode).
- **In-memory data store — no database, external or embedded.** **Only RAW data
  lives on the filesystem** (`data/raw/<site>/` — exactly as downloaded); every
  cleanup/transformation (nadlan→unified schema incl. prevDeals expansion, the
  messy-sample cleaning, city normalization, dedup) runs **in memory** at load
  time via pure functions in `packages/shared/src/transform/`. No cleaned
  artifacts are persisted. The result is plain typed structures inside the Node
  process: a deals array plus precomputed indexes (by city/neighborhood, per-area
  stat rollups). Rationale: the dataset is thousands of rows / a few MB — it
  trivially fits in memory, in-process lookups beat any DB round-trip, and a
  single transform path means clean data can never go stale on disk. All query
  features (filters, aggregates, comps, AVM) are pure TypeScript over these
  structures.
- **Data updates**: updating any source dataset from /admin (deals, settlements,
  population, …) reruns the full pipeline — convert → clean → derived stats —
  then re-parses everything into a fresh store and atomically swaps the
  reference — no restart, no partial reads. Derived caches (one-pagers, stat
  rollups, SSG pages) rebuild on swap; on any pipeline failure the previous
  store keeps serving and the error surfaces in /admin.
- **Mutable runtime state** (scraper flags, LLM key, circuit state, future broker
  keys): small JSON files on the droplet's persistent volume, written atomically
  (temp file + rename), loaded at boot — consistent with the no-database rule, and
  auto-deploys/restarts don't wipe flags or credentials.
- **Auth (Google OIDC)**: standard authorization-code flow; we store only the
  Google `sub`, email, display name, and locale — no tokens kept after the
  exchange, no other profile data. Session = signed HTTP-only SameSite cookie.
  User records + premium state (saved searches, watchlists, scenarios, alert
  definitions) live in the same JSON-on-volume store, one file per user. Admin =
  allowlisted emails (env). Sign-in is never required to read data or ask
  questions — quotas, not walls (challenge evaluators must see everything
  anonymous). Privacy copy in `content/site-copy.md` reflects this.
- **Caddy** sidecar (or host process) for TLS + gzip. DNS/domain: TBD (open question).

### LLM adapter
```
interface LlmProvider {
  compile(spec: CompileRequest): Promise<QuerySpec>   // fast tier, strict JSON
  narrate(rows, question, persona): Promise<Narration> // fast tier
  generate(kind, groundedContext): Promise<Document>   // quality tier (memos, briefs)
}
```
- Implementations: `anthropic.ts`, `openai.ts` (+ `mock.ts` for tests/Storybook).
  Chosen by `LLM_PROVIDER` env. Tier→model mapping in config, not code.
- **Runtime config**: the provider token is read from a config file on the droplet's
  persistent volume (mode 600, gitignored, survives image rebuilds), seeded from env
  on first boot and updatable via the admin credentials screen (validate → persist →
  hot-swap adapter). Keys never appear in logs, error messages, or client responses.
  Because /admin can now write a secret, it gets the shared-secret gate (was open
  question 3 — now decided: required before deploy, not optional).
- Reference models (Aug 2026): fast = Claude Haiku 4.5 ($1/$5 per MTok) or
  GPT-5-mini ($0.25/$2.00); quality = Claude Sonnet 5 ($2/$10) or GPT-5 ($1.25/$10).
- Prompt caching on the stable system prompt + schema (Anthropic: ~0.1× cached reads;
  OpenAI: cached input at 10%).

### Grounding & resilience (constraints 5–6)
- QuerySpec is zod-validated; invalid LLM output → one retry with the validation
  error → then deterministic fallback (keyword-parsed filter) with a visible
  "מצב מוגבל" banner. The site's tables/filters/one-pagers work with the LLM down.
- All long-form outputs are generated from a grounded context pack (rows + stats
  the engine computed) and post-checked: every number in the output must appear in
  the context pack, else the response is regenerated once, then rejected.
- Timeouts: fast tier 8s, quality tier 30s; circuit breaker flips features to
  cached/deterministic mode.
- **Abuse/budget protection** (public LLM endpoints on a personal budget): per-IP
  token-bucket rate limit on LLM routes (~10/min, generous for humans), plus a
  global daily spend breaker — when `llm_cost_usd_total` crosses 2× the daily
  budget, LLM routes flip to deterministic mode until midnight (BudgetBurn alert
  fires at 1.5× first, §Observability). Static/engine routes are never limited.

### Anti-scraping module
Protects the deal dataset (our moat) on data-bearing routes. Deception, not
blocking: a flagged scraper keeps getting HTTP 200s so it doesn't adapt.
- **Tracking**: per-client sliding-window counters in the in-memory store
  (client = IP + session cookie + UA hash). Signals: request volume on data
  routes, and enumeration patterns (sequential walking of deal/neighborhood IDs,
  near-zero inter-request variance).
- **Thresholds deliberately high** — no human browsing pattern gets near them:
  flag at >1,000 data-route requests/hour or >5,000/day per client, or a
  confident enumeration pattern sustained for 10+ minutes.
- **Action on flag**: data routes return **plausible fake data** — prices and
  attributes perturbed from realistic distributions, *deterministic per
  (client, resource)* so repeated fetches stay self-consistent and the poisoning
  is hard to detect. Flag auto-expires after 24h (re-triggers if behavior
  persists). Never a 403/429 — the scraper sees a healthy site.
- **Alert + visibility**: `scraper_flagged_total` / `scraper_poisoned_responses_total`
  metrics; Prometheus rule `ScraperFlagged` (warn) fires on each new flag via the
  existing webhook. /admin lists flagged clients (id, window stats, first/last
  seen) with a manual unflag.
- **Exemptions — never poisoned**: SSG content pages for verified search-engine
  bots (reverse-DNS-verified Googlebot/Bingbot — poisoning them is SEO cloaking),
  `/admin`, health checks, and the (future) keyed broker API. LLM routes are
  already covered by rate limits — poisoning generated text is pointless spend.
- **Honesty boundary**: fake responses carry no visible marker but are logged
  server-side (client, resource, seed) so any dispute can be audited.

### Cost model @ 10k requests/day (assumptions in parentheses)
| Route | Share | Tokens/req (in uncached + cached / out) | Anthropic/day | OpenAI/day |
|---|---|---|---|---|
| Cached pages & static (one-pagers, retro) | 60% | 0 — served from disk | $0 | $0 |
| NL compile+narrate (fast tier) | 35% | 0.4K + 2K cached / 0.15K | ~$5.0 | ~$1.6 |
| Long-form memos (quality tier) | 5% | 3K + 2K cached / 1K | ~$8.5 | ~$7.1 |
| **Total** | | | **~$13/day (~$400/mo)** | **~$9/day (~$260/mo)** |

At 10×: raise cache hit rate (normalize+cache NL questions, ~30% dedupe), move
one-pager regeneration to batch API (50% off), and demote narrate to templates for
the top-20 question shapes. Droplet cost is noise (~$12/mo).

### Observability — Prometheus metrics, scraper container, SLA alerts

The deploy is a small **docker-compose stack** on the droplet: `app` (Node server),
`caddy` (TLS), `prometheus` (scraper + rule evaluation). Prometheus scrapes
`app:9464/metrics` over the internal compose network only — the metrics port is
never published; its own UI is reachable only via SSH tunnel or the Caddy-gated
`/admin` proxy.

**Metrics** (prom-client):
- *System*: default Node metrics — process CPU/RSS, heap, event-loop lag, GC,
  open handles — plus `deals_loaded` gauge and `store_swap_timestamp`.
- *Site usage*: `http_requests_total{route,method,status,persona}`,
  `http_request_duration_seconds` histogram (per route class: static / engine /
  llm-fast / llm-quality), `cache_hits_total{layer}`,
  `llm_requests_total{provider,tier,feature,outcome}` (outcome: ok / invalid-json /
  timeout / provider-error / grounding-reject), `llm_tokens_total{provider,tier,direction}`,
  `llm_cost_usd_total{provider}`, `llm_circuit_state`, `fallback_responses_total`.
- The /admin cost meter and the per-request log line (route, persona, cache hit,
  provider, tokens in/out, latency, validation result) read from the same counters —
  one instrumentation layer, two consumers. This is also the architecture-session
  evidence (constraint: "know what it costs").

**SLOs** (what the alerts measure against):
| SLO | Target |
|---|---|
| Availability (non-5xx of all requests) | 99.5% over 30d |
| Static/engine routes p95 latency | < 300ms |
| LLM fast-tier routes p95 latency | < 4s |
| Grounded answer rate (non-fallback of LLM requests) | > 95% over 1h |
| Daily LLM spend | < 1.5× cost-model budget |

**Alert rules** (`ops/prometheus/alerts.yml`, evaluated by Prometheus; delivery via
a free webhook receiver — ntfy/Telegram — chosen at deploy, no Alertmanager container
in Phase 1):
- `SiteDown`: `up{job="app"} == 0` or probe of `/` failing — for 2m. Page.
- `ErrorRateHigh`: 5xx ratio > 1% over 5m. Page.
- `LatencySLABreach`: static/engine p95 > 300ms or llm-fast p95 > 4s, for 10m. Warn.
- `LlmDegraded`: circuit open, or fallback ratio > 5% over 1h. Warn.
- `BudgetBurn`: `increase(llm_cost_usd_total[1d])` > 1.5× daily budget. Warn.
- `MemoryPressure`: RSS > 80% of droplet RAM, or event-loop lag p99 > 200ms, 10m. Warn.
- `DataStale`: `time() - store_swap_timestamp` > 45d (deals feed stopped). Info.
- `ScraperFlagged`: `increase(scraper_flagged_total[10m]) > 0` — a client crossed
  the anti-scraping threshold and is now served fake data (§ Anti-scraping). Warn.

## 7. Data layer (already built — reuse, don't rewrite)

- `data/raw/<site>/` = as downloaded — the ONLY persisted data. Cleaned data exists in memory only (shared transform functions), never on disk.
- Pipeline scripts (all TypeScript): `fetch_nadlan_deals.ts` (headless-Chrome fetch,
  no-arg = most-populous undownloaded settlement), `convert_nadlan.ts` (nadlan →
  madlan schema incl. prior-sale rows `-P1/-P2`), `analyze.ts` (clean + report),
  `avm.ts` (hedonic AVM prototype), `nadlan_settlements.ts` (settlement list +
  population), `download_yeshuvim.ts`, shared `paths.ts`.
- Unified deal schema = the `Deal` zod schema in `packages/shared/src/deal.ts`.
  nadlan rows lack condition/amenities (NA) — features must degrade per-column.
- Known data truths: source-reported prices skew ~₪300K above tax-authority;
  ~520-row sample makes n<5 cells common; nadlan captures cap at ~1000 deals per
  settlement (anonymous limit).

## 8. Working conventions

### Testing: property-based first
- Unit/functional tests use **property-based testing with fast-check** (the
  ecosystem standard — TS-native, actively maintained, ~34M weekly downloads, and
  the only mainstream JS option with fully **integrated automatic shrinking**,
  which survives `.map/.chain/.filter`-composed arbitraries; jsverify and
  testcheck-js also shrink but are unmaintained since ~2018).
- Runner: **Vitest** via `@fast-check/vitest` (`test.prop`). Failing cases print a
  seed; reproduce with `fc.assert(..., { seed, path })` — commit the seed in the
  regression test.
- **`zod-fast-check`** derives arbitraries from the same zod schemas that validate
  LLM output (QuerySpec etc.) — one source of truth for shape and generation.
- Property targets (grow this list): engine invariants (filtered results ⊆ store;
  aggregates equal a naive recompute; comps are symmetric in distance), parser
  total-functions (Hebrew floor labels, street splitting, CSV round-trip never
  throws on arbitrary rows), grounding post-check (every number in a narration
  appears in its context pack), mortgage math bounds (payment ≤ PTI cap, loan ≤ LTV
  ceiling for all inputs), atomic store swap (model-based test: readers never
  observe a mixed dataset).
- Example-based tests are allowed for fixed known answers (e.g. a specific
  neighborhood's median from a frozen fixture) — but any bug fix ships with a
  property or a seeded regression case, not just the one example.
- **LLM prompt behavior**: CI never calls a live model — it runs the full pipeline
  (compile → validate → engine → narrate → grounding post-check) against recorded
  provider responses via the mock adapter (deterministic, free). Separately, a
  versioned **eval set** (~30 questions across the 7 locales with expected
  QuerySpecs) runs against the live model manually before releases that touch
  prompts/models; results are committed alongside the set so drift is visible in
  git history.

### Repository layout

```
├── CLAUDE.md · PRODUCT_IDEAS.md · madlan_tech_lead_challenge.md
├── content/site-copy.md            # authored company-shell copy (he + en masters)
├── design/                         # UX canvas working files (*.dc.html, canvas.json)
├── docs/                           # UX_DESIGN.md, ai-work-log.md, decisions
├── data/
│   ├── raw/<source-site>/          # as downloaded (nadlan.gov.il, data.gov.il, madlan)
│                                   # (no clean/ tree — transforms are in-memory only)
├── packages/
│   ├── shared/src/                 # zod schemas (QuerySpec, Deal, api), deal model,
│   │                               # mortgage rules, i18n types — imported everywhere
│   ├── server/
│   │   ├── src/
│   │   │   ├── routes/             # REST endpoints (api/, auth/, admin/, contact)
│   │   │   ├── engine/             # store.ts (in-memory + swap), query, comps, avm, stats
│   │   │   ├── llm/                # provider.ts (interface), anthropic.ts, openai.ts,
│   │   │   │                       # mock.ts, prompts/, quota.ts
│   │   │   ├── grounding/          # QuerySpec validation, context packs, post-checks
│   │   │   ├── ssg/                # one-pager/company-page generation (runs at build + swap)
│   │   │   ├── auth/               # Google OIDC, sessions, allowlist
│   │   │   ├── antiscrape/         # tracking, flagging, fake-data generator
│   │   │   ├── metrics/            # prom-client registry + route instrumentation
│   │   │   └── state/              # JSON-on-volume runtime state (atomic writes)
│   │   └── test/                   # fast-check properties, recorded LLM fixtures, evals/
│   ├── web/
│   │   ├── src/
│   │   │   ├── pages/              # buy/ sell/ brokers/ invest/ advisors/ admin/ company/
│   │   │   ├── components/         # Radix+Tailwind components (each with .stories.tsx)
│   │   │   ├── locales/            # he/ en/ ar/ zh/ hi/ es/ fr/
│   │   │   └── styles/             # tailwind config, tokens
│   │   └── .storybook/
│   └── pipeline/src/               # fetch_nadlan_deals.ts, convert_nadlan.ts, analyze.ts,
│                                   # avm.ts, nadlan_settlements.ts, download_yeshuvim.ts, paths.ts
├── e2e/                            # Playwright smoke + axe + visual snapshots
├── ops/                            # docker-compose.yml, Caddyfile, prometheus/{prometheus.yml,
│                                   # alerts.yml}, deploy scripts
├── .github/workflows/              # ci.yml (PR gates), deploy.yml (main → droplet)
└── package.json · tsconfig.base.json · biome.json · playwright.config.ts
```

### Repo structure & tooling (decided)
- **npm workspaces monorepo**: `packages/server` (Fastify, engine, LLM adapter,
  SSG generator), `packages/web` (React + Storybook), `packages/shared` (zod
  schemas, deal model, types — single source of truth for server, web, and
  test-arbitrary generation), `packages/pipeline` (the existing fetch/convert
  scripts move here). One lockfile; typed imports across packages.
- **Styling**: Tailwind v4, logical properties only (`ms-*/me-*`, `start/end`) so
  RTL⇄LTR flips are free across all 7 locales; design tokens in Tailwind config.
- **Components**: Radix primitives (headless, a11y- and RTL-aware) styled with our
  Tailwind system; every component ships a Storybook story (rendered RTL + LTR).
- **Charts**: Recharts, themed with our design tokens; used by one-pagers, trend
  views, and the /admin dashboards (usage/cost/scraper panels).
- **Analytics**: none beyond the Prometheus counters (persona/route/locale labels
  answer usage questions) — no third-party scripts, no consent banner.
- **Lint/format**: Biome (one tool, one config, one CI step).
- **UI copy / i18n**: react-i18next with **7 locales** — the 5 most-spoken
  languages worldwide (English, Mandarin Chinese, Hindi, Spanish, French) plus the
  required Hebrew and Arabic: `he` (default), `en`, `ar`, `zh`, `hi`, `es`, `fr`.
  Typed keys, strings in locale files — no inline literals in components.
  - **Direction**: `he` and `ar` are RTL, the rest LTR — `dir`/`lang` set per
    locale on `<html>`; layout must be direction-agnostic (logical CSS properties,
    RTL-safe components; Storybook renders each story in RTL and LTR).
  - **Formatting**: numbers/dates/currency via `Intl` per locale; prices always ₪.
  - **Data stays Hebrew**: deal records (cities, streets, types) are Hebrew at the
    source. Non-Hebrew UIs show Hebrew place names with transliterated/English
    settlement names alongside where we have them (`name_en` in settlements data).
  - **Language switcher**: in the header on every page; choice persisted
    (localStorage + `?lang=` for shareable links) and applied instantly — no
    reload, `dir` flips with it.
  - **Any-language input**: free-text features (ask-the-deals, requirement
    translator, broker property description, search) accept input in *any*
    language, independent of the UI locale — the compile step is language-agnostic
    by design (the LLM normalizes the question; no per-language parsing code).
    Entity resolution maps place/property terms in any script to the canonical
    Hebrew data values ("Tel Aviv" / "تل أبيب" / "特拉维夫" → תל אביב) via the
    settlements `name`/`name_en` table plus an alias list the compile prompt
    carries; unresolved names come back as a "did you mean" clarification, never
    a silent guess.
  - **LLM output language** follows the UI locale (a locale parameter in narrate/
    generate prompts) regardless of input language. Hebrew remains the product's
    native, challenge-graded path.
  - **SSG × locales**: content pages are pre-generated in `he` only; other locales
    render on demand and cache forever until the next data swap (avoids ×7-ing the
    quality-tier generation cost — see cost model).
- **E2E**: a Playwright smoke pack (~5 RTL flows: one per persona, admin gate,
  LLM-down fallback banner) runs in CI against the built container image.
- **Branching**: short-lived branches + PRs into main; CI must be green on the PR
  before merge. Nothing pushes straight to main — merge is the deploy trigger.
- **CI/CD**: GitHub Actions — typecheck, Biome, property tests, docker build,
  Playwright smoke on every PR; **green main auto-deploys** to the droplet
  (ssh + compose pull/up). Rollback = revert commit (redeploys prior image) or
  `compose up` the previous tag manually.
- **Extra CI quality gates** (all enforced on PRs):
  - *a11y*: Playwright+axe on the key pages, run in both RTL and LTR.
  - *Coverage floor*: 80% line/branch on `packages/server` and `packages/shared`
    (UI packages exempt — their gates are stories, axe, and visual regression).
  - *Visual regression*: Playwright screenshot diffs of Storybook stories in
    RTL + LTR; snapshots committed, updated only via explicit `--update` commits.

### General
- React + Storybook for all UI, same-host serving; stories per component.
- Conventional commits after each completed step; no AI attribution in commits.
- Temp/scratch files never in the repo.
- `PRODUCT_IDEAS.md` is the product backlog; this file is the binding spec.
  Update both when scope decisions change.

## 9. Open questions

1. Site name + domain (needed before deploy; droplet IP works for dev).
2. Which provider's key is seeded at deploy time (cost table above) — rotatable
   later from the admin credentials screen either way.

## 10. Next step

UX design pass: wireframes per section, RTL layout system, component inventory,
Hebrew microcopy tone. Then Phase 1 build.

## 11. Constraint compliance & proof (audit)

Each of the seven non-negotiable constraints from `madlan_tech_lead_challenge.md`,
qualified against the **actual code in this repo** (not the spec's aspirations),
with a file-level proof pointer and an honest verdict. Verdicts: **MET** /
**PARTIAL** (works, deviates from the spec detail) / **GAP** (not yet built).
Re-audit this table whenever a constraint's implementation changes.

| # | Constraint | Verdict | Proof |
|---|---|---|---|
| 1 | Live and public URL | **GAP** (deploy-ready) | The full stack exists and is one command from public: `Dockerfile`, `ops/docker-compose.yml` (app + Caddy + Prometheus + Grafana), `ops/Caddyfile` (auto Let's Encrypt via `SITE_ADDRESS`), documented in `README.md` (`docker compose -f ops/docker-compose.yml --env-file ops/.env up -d --build`). What's missing is only the *act* of deploying to a droplet + a real domain (open question §9.1); `config.publicUrl` still defaults to `https://localhost:3000` (`config.ts:39`). Nothing is live yet. |
| 2 | Hebrew, RTL | **MET** | `i18n.lng` defaults to `he`, `fallbackLng: he` (`packages/web/src/i18n.ts:19-20`); `<html dir>` set to `rtl` for he (`i18n.ts:28,39`); Tailwind logical properties (`ms-*/me-*`) throughout; deal data is Hebrew at source. |
| 3 | LLM does real work | **MET** | The spine: `LlmSpine.compile()` turns free text (any language) into a zod-validated `QuerySpec` (`packages/server/src/llm/provider.ts:52-80`); the deterministic engine computes every number; `narrate()`/`generateBrief()`/`generatePricingMemo()`/`generateThesis()`/`generateCompsMemo()` only phrase engine output. The model computes nothing. |
| 4 | 10k/day on budget, know the cost | **PARTIAL** | *Known & designed:* live cost meter `llmCostUsd` + per-model `PRICING` + `meter()` (`provider.ts:28-31,373-376`); per-process response cache auto-invalidated by data change (`provider.ts:285-315`); templated (LLM-free) narration for high-volume features (`engine/investThesis.ts`); cost-model table (§6). *Missing vs §6:* no per-IP token-bucket rate limit and no daily-spend circuit breaker yet. |
| 5 | Never state what the data doesn't support | **MET** | Grounding post-check: every number in a narration must appear in the context pack, else regenerate once then return `null` — `isGrounded`/`isGroundedPrices` (`provider.ts:430-485`); the narrator only ever sees `contextPack()` (`provider.ts:391-411`); `enoughData` (n<5) is a first-class visible response; the data table is always rendered as ground truth. Also enforced in the equity-radar anomaly guards (`engine/investEquity.ts:16-27`). |
| 6 | Survive the model slow/wrong/unavailable | **PARTIAL** | `spine.available()` gates every LLM path; provider errors are caught → `null` (`provider.ts:311-314`); 20s timeout + `maxRetries:1` on both providers (`provider.ts:326,356`); deterministic `fallbackCompile`/`fallbackCompileComps` run when the model is down or returns junk (`llm/fallback.ts`), surfaced to the UI as `mode:'fallback'` → "מצב מוגבל" banner (`web/src/components/AnswerCard.tsx`). *Deviates from §6:* one 20s timeout, not the 8s/30s tiers; no explicit circuit breaker (the null-fallback covers it functionally). |
| 7 | Built with AI, short work log incl. one caught bad answer | **MET** | `docs/ai-work-log.md` — how the build was run with AI, plus two caught bad answers (the equity-radar ₪170M-on-a-₪900K-deal anomaly, and the "missing schools = backfill bug" misdiagnosis). |

**Blocking gaps for submission** (in order): (1) **deploy to a real public URL** —
the single most important constraint; the `ops/` compose/Caddy stack is built and
deploy-ready, so this is now just provisioning a droplet + domain and running the
one compose command (open question §9.1). Everything else runs today. Secondary:
(4/6) the abuse/budget rate-limiter + spend breaker and the tiered timeouts, both
described in §6 but not yet coded.
