# Real-Estate Platform Landscape & Product Ideas for the Deals Dataset

Research across Madlan, Zillow, Redfin, Realtor.com, Opendoor, Compass, and HouseCanary,
followed by ten product ideas that can be built on top of `madlan_deals_sample.csv` —
going beyond statistical analysis of the data.

## 1. Platform landscape

### Madlan (madlan.co.il)
Israel's analytics-heavy portal (founded 2012, product launched 2013):
- Listings search — sale / rent / commercial / new construction projects
- Closed-deal price database (tax-authority transactions) down to street and building level
- National price heatmap
- Neighborhood pages: median prices, ₪/sqm trends, demographics, school ratings,
  resident reviews, safety, noise and nuisances, cellular antennas, planned construction
- New-project pages from developers, agent/brokerage directory and broker index
- Mortgage advisor directory

### Zillow (US)
- **Zestimate** — daily AVM covering 104M+ homes; the industry benchmark
- **Showcase** premium listings: interactive 3D floor plans, virtual staging,
  **SkyTour** (Gaussian-splatting drone flyovers)
- **Offer Insights** — simulates how different offer prices would perform
- **BuyAbility** + Zillow Home Loans (mortgage affordability and origination)
- Rentals with full cost/fee breakdowns, tour itineraries
- Natural-language search and a ChatGPT app

### Redfin / Realtor.com / Opendoor / Compass
- Redfin: MLS-fed search, Redfin Estimate, salaried-agent brokerage, instant cash offers
- Realtor.com: AI natural-language + photo search (300+ searchable terms), schools data
- Opendoor: iBuying (instant cash offers), free comps tools, multi-market investor support
- Compass: agent-side AI Assistant, pricing and marketing tools for brokers

### HouseCanary (US, B2B)
- Valuation/analytics **API** for lenders and investors
- **CanaryAI** — photo-based, condition-adjusted valuations (computer vision)
- As-of-date historical AVM reports; rental estimates

### Yad2 (Israel, context)
Classifieds market leader; minimal analytics — listings volume without deal intelligence.

## 2. What's missing in the Israeli market

1. **No trusted AVM** — nothing like a Zestimate exists for Israeli addresses.
2. **No offer/negotiation intelligence** — asking-vs-closed-price gap is invisible to buyers.
3. **Manual appraisal** — bank appraisals are human-only; no comps API exists.
4. **No condition-aware analytics** — condition (משופץ/דורש שיפוץ) is collected but never priced.
5. **No urban-renewal scoring** — TAMA 38 / pinui-binui potential isn't quantified per building.
6. **No safe-room intelligence** — ממ"ד presence became critical post-2023; nobody prices it.
7. **No deal-verification layer** — owner/broker-reported prices are unvalidated.
8. **No conversational access** — you can't just *ask* the deal database a question.

## 3. Top 10 product ideas buildable on this dataset

The schema: location (city/neighborhood/street), physical attributes (type, rooms, sqm,
floor/total_floors, year_built), condition, four amenities (elevator, parking, balcony,
safe room), deal date, price, and **source** (tax authority / broker / owner).
Evidence figures below come from the cleaned sample (514 deals, 2021–2026).

### 1. DealEstimate — an Israeli AVM
Hedonic / gradient-boosted valuation model trained on closed deals, producing a live
estimate + confidence band for any address. Size alone correlates 0.7 with price;
adding neighborhood, condition, floor and amenities yields a defensible Zestimate-class
model. **The single biggest gap between Madlan and Zillow.**

### 2. Fair-Deal Score (negotiation intelligence)
Compare any asking price against model prediction + nearest closed comps:
"this listing is 8% above what similar apartments actually closed for."
Uses the `source` field: tax-authority deals (58% of the sample) are ground truth;
broker/owner-reported deals skew ~₪300K higher — the gap itself is the product.
Analog of Zillow's Offer Insights, but built on *closed* prices, which the US lacks.

### 3. Renovation-ROI engine
The dataset uniquely carries `condition`. Observed spread: דורש שיפוץ trades ~25% below
renovated stock (₪36.2K vs ₪46.6K/sqm). Per-neighborhood spread → a buy-renovate-refi
opportunity finder: "renovation in this neighborhood returns ₪X per ₪1 spent."
Serves flippers, homeowners, and contractors (lead-gen).

### 4. Urban-renewal radar (TAMA 38 / pinui-binui)
`year_built` + `condition` + `total_floors` + missing elevator identifies buildings that
are statistical candidates for urban renewal, and prices the expected uplift from
comparable renewed deals. Deeply Israel-specific; no platform quantifies this today.

### 5. Safe-room gap map (ממ"ד intelligence)
Safe rooms show the largest amenity premium in the data: **+13% per sqm** (vs +10%
parking, +9% elevator, ~0% balcony). Map safe-room penetration by neighborhood and
building age; sell risk-adjusted pricing to buyers, and the gap map to insurers and
municipalities. Post-war demand makes this a headline product.

### 6. Comps-as-a-Service API (B2B)
A nearest-neighbor comparable-deals engine (match on neighborhood, type, sqm, condition,
amenities, recency) exposed as an API for banks, appraisers and mortgage underwriting —
HouseCanary's playbook applied to a market where appraisal is still fully manual.

### 7. Deal-trust layer (verification & anomaly detection)
The sample itself contains conflicting duplicate deal_ids, ₪0/₪18K prices, and 23 rows
where reported ₪/sqm contradicts price÷size. Source-aware validation → a "verified deal"
badge, manipulation alerts, and a clean-data feed sold downstream. Trust is the moat for
any platform built on reported transactions.

### 8. Investor scanner (yield, undervaluation, arbitrage)
Cross-city ₪/sqm spans 5x (Tel Aviv ₪80K vs Be'er Sheva ₪16K). Model residuals flag
individual underpriced deals; neighborhood-level deal velocity and price trend feed
arbitrage alerts and a portfolio simulator for remote investors — Opendoor/HouseCanary
investor tooling for the Israeli market.

### 9. Neighborhood-trajectory forecasting (gentrification early warning)
Beyond price trends: track the *composition* of deals — rising share of
renovated/new-from-developer conditions, shrinking sizes, accelerating deal velocity —
to detect neighborhoods transitioning 12–24 months before prices reflect it.
Sold to buyers ("get in early") and developers (land acquisition).

### 10. Conversational deal intelligence
LLM interface over the deal database: "What did renovated 4-room apartments with parking
in אם המושבות close for in the last year?" → grounded answer with the actual deals cited,
plus auto-generated neighborhood reports. Zillow/Redfin/Realtor.com all shipped
ChatGPT-style search in 2025; nobody has it over Israeli *closed-deal* data — and
Hebrew-native querying is itself a differentiator.

## 4. 20 LLM-native product ideas (challenge-fit)

The ideas above go beyond statistics; this section is filtered specifically for the
challenge's constraints: the LLM must do real work (not summarize), everything must be
grounded in the data, Hebrew/RTL, cheap at 10k requests/day, resilient to model failure,
and buildable in ~5 focused hours. For each idea, the key line is *what the LLM actually
does* — that's the axis being evaluated.

Ideas are grouped by who they serve. Numbers are stable IDs (kept from the original
list), so cross-references like "build #1 as the spine" stay valid.

### A. For buyers

**1. "שאל את העסקאות" — NL-to-query analyst.** User asks in free Hebrew ("כמה שילמו על
4 חדרים עם ממ"ד בחולון ב-2025?"); the LLM compiles the question into a structured
query/filter spec, deterministic code executes it on the CSV, and the LLM narrates only
the returned numbers. Grounded by construction — the model never sees prices it didn't
get back. **The strongest fit for all 7 constraints.**

**3. Buyer requirement translator.** Buyer writes a messy paragraph of wants ("קרוב
להורים בראשון, חשוב מעלית, עד 2.5 מיליון"); LLM converts it to hard/soft constraints,
code scores all deals as "what your money actually bought people like you," and the LLM
explains the trade-offs (e.g., "בתקציב שלך ויתרו בדרך כלל על חניה").

**4. Negotiation brief ("תיק משא ומתן").** Given a target asking price, code computes
where it sits versus comparable closed deals; LLM drafts the buyer's negotiation script
in Hebrew with every claim footnoted to a deal ID. Refuses to argue when comps are too
few — which satisfies the no-unsupported-claims constraint visibly.

**6. Neighborhood one-pager generator.** Precompute stats per (city, neighborhood); LLM
renders a Hebrew market brief per area, cached — 10k requests hit ~40 cached pages,
near-zero marginal cost. A great cost-economics story for the architecture session.

**7. First-buyer reality check ("מחיר למשתכן reality check").** Interactive Hebrew
explainer where the LLM answers "what does X₪ buy me" strictly from bucketed data,
teaching first-time buyers which trade-offs are normal at each budget tier.

**11. Fair-Deal Score with LLM-written verdicts.** Code scores each deal against its
comp cohort; LLM assigns one of a fixed set of Hebrew verdicts + a two-sentence
rationale, constrained to structured output so it can't invent numbers.

**14. Safe-room (ממ"ד) premium explorer.** Code isolates the safe-room price premium
per area; LLM answers "is it worth paying for" per user context — very Israeli,
post-war relevant, and the premium math is genuinely non-obvious.

**16. Comparison duel ("מה עדיף?").** User picks any two deals or two neighborhoods;
code computes a diff table, LLM argues both sides then gives a verdict tied to stated
user priorities. Fun demo, cheap tokens.

**17. Budget simulator chat.** Multi-turn: user adjusts budget/rooms/city; each turn
the LLM re-plans a query, code re-runs, LLM narrates the deltas ("הוספת דרישת מעלית
עלתה לך ~180 אלף לפי הנתונים").

**19. "Teach me the market" tutor.** Guided Hebrew Q&A where the LLM quizzes the user
on the real data ("נחש כמה עולה מ"ר בנאות שקמה") and corrects them with actual numbers —
LLM generates questions and grades answers; the data supplies all ground truth.

### B. For sellers

**8. Seller's pricing memo.** Seller enters their apartment's attributes; code produces
an estimate + confidence band (the existing AVM does this), and the LLM writes the
justification memo *and* an honest caveats section sized to the confidence width —
narrow band gets assertive language, wide band gets hedged language. LLM output style
driven by statistics is a strong "the model does real work" story.

**9. Yearly market retrospective ("דו"ח שוק 2024–2025").** Code computes trends by
city/type; LLM writes a journalist-grade Hebrew report with charts, regenerated only
when data changes — the seller's "is now a good time to list" context. One URL, fully
static-servable, survives model downtime trivially.

**13. Renovation arbitrage finder.** Code computes the "דורש שיפוץ vs. משופץ" price gap
per neighborhood; LLM writes renovation-ROI verdicts — "renovate before listing or sell
as-is" — and explains which gaps are statistically meaningful vs. noise (small n).

**15. Urban-renewal candidate ranker.** Code filters old (pre-1980), low-rise,
no-elevator buildings; LLM writes the "why this street profile fits pinui-binui"
reasoning per cluster — for owners weighing hold-for-uplift vs. sell-now — clearly
labeled as inference from building attributes, not fact.

### C. For brokers

**2. Comps report generator.** Broker describes a property in plain Hebrew; LLM extracts
structured attributes, code finds the k nearest comparable deals, LLM writes the
appraiser-style comps memo citing each deal by ID. LLM does extraction + professional
writing; the math stays in code.

**10. Listing-ad writer with a truth constraint.** Broker inputs a property; LLM writes
the Yad2/Madlan-style ad but is *only allowed* claims verifiable from the input + comp
data ("מתחת למחיר השוק ב-7% לפי 12 עסקאות"). A hallucination-suppression showcase.

**18. Deal alert composer.** Broker states a client's standing interest in Hebrew; LLM
compiles it into a stored filter, and a periodic job has the LLM write personalized
alert digests when matching deals appear (simulate arrival by streaming the CSV by
deal_date). Shows productionizing instinct.

**20. Broker copilot API.** One endpoint: POST a property JSON, get back comps,
estimate, confidence band, and an LLM-written Hebrew summary with citation IDs — the
Comps-as-a-Service idea from section 3, but with the LLM layer as the product. Easy to
show cost-per-call math at 10k/day.

### C2. For yazamim (יזמים — professional buy/flip/sell entrepreneurs)

**21. Flip screener ("סורק עסקאות").** Code scores every current-market deal for
buy-renovate-sell potential: the neighborhood's דורש-שיפוץ↔משופץ price gap (#13)
× the deal's undervaluation residual (#8's AVM) × local deal velocity → expected
gross ROI and estimated hold time. LLM writes the per-deal investment thesis with
every number cited, and refuses a thesis where cell sizes are too small.

**22. Equity radar (acquisition leads).** Uniquely enabled by our nadlan.gov.il
prior-sale histories (`-P1/-P2` rows): find assets whose owners bought many years
ago at a fraction of today's value (high equity, statistically likelier sellers),
overlay urban-renewal candidacy (#15). Code builds the lead list; LLM drafts the
outreach rationale per cluster — clearly labeled inference.

**23. Portfolio & exit timing.** Enter held assets; each data refresh re-values
them (AVM), tracks neighborhood trend/velocity, and the LLM writes a quarterly
"hold vs. sell" memo per asset grounded in the computed deltas.

### C3. For mortgage advisors (יועצי משכנתאות)

**24. Client affordability workbench.** Multi-client dashboard over the §5
mortgage engine: per client (income, cash, buyer type) → true budget per
area/land-status, matching live deals, exportable per-client report the advisor
can present — the advisor-facing face of the buyers' mortgage advisor.

**25. Bank-policy matrix, crowd-maintained.** The bank×area LTV matrix (§5) as a
living dataset: advisors consume it *and* submit updates from deals they close
(with change history and confidence per cell). The data flywheel becomes the
moat — nobody else has a current, field-sourced version of this table.

**26. Qualified-lead feed.** Buyers who complete the mortgage-advisor flow can
opt in to be contacted; advisors get financing-scored leads (budget, buyer type,
target areas) — the natural monetization of the buyers' free tool.

**27. Refinancing radar (מיחזור משכנתא).** Every deal carries its date; join it
with the Bank of Israel interest-rate history to estimate the rate environment
each buyer locked in (e.g. 2021–2022 prime ~1.6% vs. today). Code ranks deals by
estimated refinancing benefit (rate delta × loan size proxy from price/LTV ×
time remaining); the LLM writes the per-deal outreach brief ("bought 03/2022 at
~X%, current ~Y%, estimated saving ₪Z/mo — clearly labeled as an estimate").
Advisors get a prioritized call list that renews with every rate change and data
refresh.

### D. For system administrators (platform / data ops)

**5. "Explain this deal" anomaly explainer.** Code flags statistical outliers (price/sqm
far off the neighborhood median); LLM generates ranked *hypotheses* (data error, garden
apartment, distressed sale) explicitly labeled as hypotheses vs. facts — a triage queue
for the data team, and the same output doubles as a user-facing explanation. Demonstrates
the grounded/ungrounded boundary in the UI itself.

**12. Data-quality auditor.** LLM reviews rows flagged by rule-based checks (floor >
total_floors, impossible price/sqm, year_built vs. condition mismatch) and classifies
each as data-entry error / plausible edge case / needs-human, with reasoning. Directly
answers the brief's "the data is real-world shaped, we didn't clean it."

### Recommendation

Build **#1 as the spine** and get **#2, #6, and #8 nearly free** on top of it — one
product per audience (buyers get #1 and #6, brokers #2, sellers #8) — because they
share one architecture: LLM compiles Hebrew → structured query, deterministic code
computes on the rows, LLM narrates only returned values, with per-neighborhood caching.
That architecture is itself the answer to four of the seven constraints (grounding,
cost, fallback — cached/deterministic results still render when the model is down — and
"the LLM does real work"), and it reuses the AVM already committed.

**Caution:** with ~520 rows, any idea slicing by (neighborhood × rooms × condition)
hits cells with n<5 constantly. Whatever gets built, the "I don't have enough data to
say" path should be a first-class, visible feature — constraint 5 turned into a selling
point at the demo.

## 5. Mortgage Advisor — "כמה בית אני באמת יכול להרשות לעצמי"

Input: net monthly household income + cash on hand. Output: the deals from the dataset
this buyer can actually close, computed under real Israeli mortgage rules — not a generic
affordability slider. The LLM's role: explain the binding constraint in Hebrew ("ההון
העצמי שלך מספיק ל-2.1M אבל ההכנסה מגבילה אותך ל-1.87M"), and re-plan when the user
changes inputs. The engine is deterministic.

### The affordability engine (Bank of Israel rules, uniform across banks)

Per the Banking Supervision directives (ניהול בנקאי תקין 329):

| Constraint | Regulatory limit | Bank practice |
|---|---|---|
| Max LTV — דירה יחידה (first/only home) | 75% | as regulated |
| Max LTV — משפרי דיור (replacement home) | 70% | as regulated |
| Max LTV — דירה להשקעה (investment) | 50% | as regulated |
| Payment-to-income (יחס החזר) | ≤50% of net income | banks approve ~36–40% |
| Rate mix | ≥⅓ fixed rate | — |
| Max term | 30 years | — |

Worked example (net ₪20K/mo, ₪500K cash, first home, ~5%/25yr):
max payment 40% → ₪8K/mo → supports ≈₪1.37M loan; cash as 25% equity allows a ₪2.0M
home needing a ₪1.5M loan → **income is the binding constraint → budget ≈₪1.87M**.
Purchase costs (מס רכישה, lawyer ~1.5%, broker ~2%) must come off the cash first.

### The location layer — where the deal is changes the financing %

The 75/70/50 ceilings are *national*; no bank may exceed them anywhere. What varies by
location is each bank's **internal risk policy**, driven almost entirely by land
registration status — and that is strongly geographic:

| Bank | בתוך הקו הירוק, טאבו מוסדר | יו"ש — עירוני מוסדר (אריאל, מעלה אדומים) | יו"ש — ישוב קהילתי בר-רשות (למשל אורנית) | נחלה במושב / קיבוץ | ללא רישום טאבו (חברה משכנת, מושע) |
|---|---|---|---|---|---|
| מזרחי-טפחות (37% מהשוק) | up to reg. max | lends; the specialist for יו"ש | lends; the go-to bank, case-by-case % | ~50–60% | lends; specializes in complex deals |
| הפועלים / משכן | up to reg. max | lends, reduced % | case-by-case, often reduced | ~50–60% | stricter terms |
| לאומי | up to reg. max | lends, reduced % | case-by-case | ~50–60% | stricter terms |
| דיסקונט + מרכנתיל | up to reg. max | case-by-case | case-by-case | ~50–60% | specialist for מושע (עד 20 בעלים) ודירות מפוצלות |
| הבינלאומי | up to reg. max | often declines | often declines | rarely | rarely |
| בנק ירושלים | up to reg. max | case-by-case | case-by-case | case-by-case | case-by-case |

Documented patterns behind the table (banks do not publish per-city rate cards; the
percentages surface through advisors and industry coverage):

- **Beyond the Green Line financing drops to ~60%** vs 75% inside it, and some banks
  decline entirely; the drop depends on the settlement's land regime: civil-administration
  registered cities (easiest) → WZO "בר-רשות" community settlements → manual Jordanian-era
  registry in western Samaria (hardest). Oranit-style bar-rashut is the middle tier: most
  banks will lend, at reduced % or with extra collateral, and מזרחי-טפחות is consistently
  named the specialist.
- **Moshav/kibbutz nachalot get ~50–60%** — the land is רשות מקרקעי ישראל leasehold that
  cannot be freely sold, so banks cap financing regardless of the buyer's profile.
- **Arab localities are the extreme case of the same mechanism**: widespread unregistered
  land means mortgages there are ~2% of the national pool vs 21.4% population share, with
  ~0.3pp higher rates — often replaced by unsecured housing loans. A financing-aware
  product must model "which banks will even lend here," not just the %.

### Why this is a product

Madlan today has only a mortgage-advisor *directory*; Zillow's BuyAbility proves the
funnel value of income-first search. Uniquely for Israel, the same apartment price is
affordable in פתח תקווה and out of reach in אורנית for the identical buyer (₪500K cash
at 75% LTV → ₪2.0M budget; at 60% → ₪1.25M). No Israeli site computes that. The deals
dataset supplies the inventory; the table above supplies the financing layer; the LLM
narrates the constraint math and drafts the "what to ask each bank" checklist.
Data needed to productionize: a maintained bank-policy matrix (partner with mortgage
advisors — they are also the monetization channel: qualified, financing-scored leads).

## Sources
- https://zillow.mediaroom.com/2025-07-15-Summer-just-got-hotter-Zillow-debuts-five-powerful-new-features
- https://www.zillowgroup.com/news/zillow-showcase-brings-listings-to-life/
- https://www.madlan.co.il/local/pricesHeatmap
- https://www.crunchbase.com/organization/madlan
- https://finder.startupnationcentral.org/company_page/madlan
- https://www.housecanary.com/blog/h1-2025-housecanary-product-highlights-innovation-in-action
- https://www.housecanary.com/products/canary-ai
- https://www.realestatenews.com/2026/07/21/compass-unveils-ai-assistant-brokerage-comparison-tool-launches
- https://www.opendoor.com/articles/real-estate-comps

Mortgage-advisor research (section 5):
- https://www.kolzchut.org.il/he/מגבלות_על_לקיחת_משכנתא (Bank of Israel LTV/PTI/term limits)
- https://www.boi.org.il/media/awzpw01q/329.pdf (ניהול בנקאי תקין 329 — housing-loan limits)
- https://yoshke.co.il/residence-is-in-judea-and-samaria/ (יו"ש: ~60% vs 75%, three land regimes)
- https://moti.org.il/article/69 (משכנתא מעבר לקו הירוק)
- https://www.evensapir.co.il/mortgage-which-bank/ (per-bank specializations: מזרחי-טפחות ביו"ש, דיסקונט במושע, market shares)
- https://www.ashlaw.co.il/משכנתא-לנחלה/ (נחלה: ~50–60% financing)
- https://www.boi.org.il/publications/pressreleases/ניתוח-שוק-המשכנתאות-ללווים-מהמגזר-הערבי-על-רקע-הכשלים-המבניים-בתחום-הדיור-במגזר-זה/ (Arab-sector mortgage exclusion: 2% of pool, +0.3pp)
- https://www.gov.il/he/service/mortgage_registration_samaria (רישום משכנתא במקרקעין ביו"ש — המנהל האזרחי)
