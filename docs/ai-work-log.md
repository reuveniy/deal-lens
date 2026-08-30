# AI work log

> Challenge deliverable (constraint #7): a short, honest account of how this build
> was done with AI assistance — including times the AI gave a bad answer that was
> caught and corrected. This is the one file that deliberately mentions AI by name
> (the project's standing rule is no AI attribution anywhere else).

## How the work was run

The whole product was built with an AI coding agent as the primary implementer,
driven by a human tech lead who set scope, made the product calls, and reviewed
every change. The working loop:

- **Spec first, code second.** `CLAUDE.md` (the binding spec) and
  `PRODUCT_IDEAS.md` (the backlog) were authored up front so the AI had a fixed
  target. Where the AI proposed architecture, it was pinned into the spec and
  then treated as normative — so later work couldn't quietly drift.
- **One architectural spine, reused everywhere.** Rather than let the AI invent a
  bespoke flow per feature, every LLM feature was forced through the same shape:
  free text → `compile` to a zod-validated `QuerySpec` → deterministic engine →
  grounded `narrate`. This made the AI's output easy to review: the model never
  computes a number, so a wrong number is always an engine bug, never a
  hallucination.
- **Parallel section builds.** Persona verticals (buy / sell / brokers / invest /
  advisors) were built by subagents working in isolated git worktrees, then merged
  with conflict resolution. This kept each unit small enough to review closely.
- **Property-based tests as the guardrail.** fast-check properties (engine
  invariants, grounding post-check, mortgage-math bounds, atomic store swap) were
  written alongside features so a regression shows up as a failing property with a
  reproducible seed, not a silent behavior change.
- **Commit after every step**, conventional messages, no AI attribution in the
  history (per project rule) — so the git log reads as a normal engineering log.

## Caught bad answers

### 1. Equity radar stated ₪170M of "equity" on a ₪900K deal

**What happened.** The AI-built equity radar (#22 — surfaces long-held,
high-equity assets as acquisition leads) produced a lead in Jerusalem showing an
estimated equity of ~₪170,000,000 against an original purchase of ₪900,000, and a
similar Haifa lead (₪4.1M price → ₪7.7M "equity"). The numbers were nonsense.

**How it was caught.** Manual review of the live output — the figure was so far
outside any plausible Israeli appreciation that it read as obviously wrong. This
is exactly the failure constraint #5 exists to prevent: *stating something the
data doesn't support.*

**Root cause.** Two compounding bugs the AI's first implementation missed:
1. The "asset" was a whole building / land parcel (thousands of m²), so the
   estimate `area-median ₪/sqm × size` exploded. Residential logic was applied to
   a non-residential record.
2. Equity was based on the *earliest* recorded sale (sometimes a nominal /
   related-party transfer), not the current owner's actual acquisition.

**Fix.** `engine/investEquity.ts`: baseline changed to the **latest** sale (the
current owner's real purchase, `latestByDate`), plus explicit guards —
`MAX_ASSET_SQM = 1000` (drop buildings/parcels) and `MAX_GAIN_PCT = 500` (drop
pricing anomalies outright). Worked-example tests were rewritten to lock the
latest-sale semantics in. Lesson: an AI will happily apply a formula to a row the
formula was never meant for; the human check is "is this number physically
possible?", and the durable fix is a bound, not a one-off patch.

### 2. "Schools are missing because the backfill is broken" — wrong diagnosis

**What happened.** Nearest-schools data was missing for a large share of deals.
The tempting (and initially assumed) explanation was that the geocoding backfill
job had failed or was incomplete.

**How it was caught.** Instead of trusting the assumption, the store was booted
and the coverage measured directly: 11,330 deals, 2,128 unique (city, street)
keys, and the geocode cache held 2,151 keys — i.e. **every** street had already
been attempted. The backfill was *complete*.

**Root cause (the real one).** The gap is structural, not a job failure:
- ~2,535 deals carry **no street at all** (mostly nadlan prior-sale `-P1/-P2`
  rows) — impossible to geocode.
- ~1,500 more sit on streets **OpenStreetMap simply can't place** (plus a handful
  of CSV-quote-artifact keys from an earlier naive parse).

Real coverage is ~64% of deals (82.6% of deals that have a street) — and that's
the ceiling, not a bug to "fix."

**Fix.** Rather than chase phantom geocodes, the product was made honest about the
gap: `localizeDeal` now sets a `hasSchools` flag using the exact key the endpoint
looks up, and the UI shows the "מוסדות חינוך" affordance **only** when records
actually exist — no dead "not located" panels. Lesson: the AI's first instinct was
to "fix the backfill"; measuring before fixing showed there was nothing to fix,
and the right move was a truthful UI, which is also constraint #5 (don't imply
data you don't have).

## What was cut, and why

Phase 1 deliberately ships he+en only (spec targets 7 locales), and the abuse
rate-limiter / daily-spend breaker described in the architecture (§6) is not yet
coded — the response cache + cost meter give us cost visibility today, and the
breaker is a fast follow. The honest constraint audit lives in `CLAUDE.md` §11.
