# UX Design — DealLens

Prototype canvas (clickable, six screens): https://claude.ai/code/artifact/74dfe314-6c0c-4121-adf8-2d76ebf2a4fe
Working files: `design/*.dc.html` + `design/canvas.json` (edit these, re-seed, republish).

## Relationship to madlan.co.il

The brief is "similar UX to Madlan". We adopt the **category conventions Madlan
follows** — hero search with intent tabs, map+results split view, tabbed
neighborhood pages with stat tiles, closed-deal tables, data-forward tone, a
green-accented clean visual language — as our IA and interaction patterns. The
**brand itself is original** (DealLens name, our own green, logo, type): we are
building a challenge product for Madlan's evaluation, not reproducing their
trade dress.

## Design tokens (→ Tailwind config)

| Token | Value | Use |
|---|---|---|
| `ink` | `#1B2A41` | headings, body, primary buttons on dark |
| `muted` | `#5D6B7A` / `faint #8A97A5` | secondary text, meta |
| `bg` | `#FAFAF7` | page ground (warm white) |
| `surface` | `#FFFFFF`, border `#E7E5DF`, subtle `#F1F0EA` | cards, chips |
| `primary` | `#0E9A6C` (hover `#0B7F59`, tint `#E6F4EE`, `#BFE5D5`) | CTAs, links, active states, series-1 |
| `secondary` | `#3E6FD9` (tint `#E9EFFB`) | series-2, advisor/seller accents |
| `premium` | `#C98A0A` (tint `#FFF9EE`, border `#EAD9B0`) | premium badges — never text on white without a label |
| `danger` | `#C43D3D` (tint `#FDF1F1`) | alerts, missing-field flags |
| radius | 12px cards · 8–10px controls · 999px chips | |
| type | Rubik 500–700 (display) · Heebo 400–700 (body); fallback "Segoe UI", Tahoma | Google Fonts, Hebrew subsets |

Chart palette `#0E9A6C, #3E6FD9, #C98A0A` validated (CVD ΔE 21.9, all checks
pass; amber is contrast-WARN → always direct-labeled). Charts: 2px lines,
recessive 1px `#EEECE6` grid, tinted area fills, hover point + dark tooltip,
end-of-line direct labels. Single-series charts carry no legend.

## IA / navigation

- Header (every page): logo · persona nav (קונים | מוכרים | מתווכים | יזמים |
  יועצי משכנתאות) · company nav (מוצרים | מי אנחנו | צור קשר) · language
  switcher · Google login. Active persona = green underline.
- Personas are *entry doors*, not silos — search and neighborhood pages are
  shared surfaces reached from any persona.
- `/admin` uses an inverted (dark-navy header) chrome so it's unmistakably a
  different surface.

## The recurring UI patterns (from the prototype)

1. **Grounded answer card** — narration text, bold numbers, then a green
   evidence chip ("מבוסס על N עסקאות") + source + refresh date. Every
   LLM-generated block on the site uses this anatomy. Claims link to deal IDs.
2. **Honest-gap element** — dashed-border quiet box: "‏6+ חדרים: 3 עסקאות בלבד —
   אין מספיק נתונים". A designed component, not an error state.
3. **Filter chips** — pill toggles (green tint when active); one row above
   results, never sidebars.
4. **Map/heat toggle** — top-corner segmented control on every map panel; pins
   sync with list selection (selected = navy, larger); heatmap = green-opacity
   choropleth + gradient legend.
5. **Confidence-shaped output** — the seller memo narrows/widens its band bar
   and changes verbal assertiveness with the data (condition chips demo this).
6. **Premium touchpoints** — amber-tinted inline banners with a lock icon at the
   exact moment of value (PDF export, branded report), never modal paywalls.
   Quota surfaces as a neutral chip ("נותרו 7 דוחות היום").
7. **Extraction chips** — broker free-text input echoes what was understood as
   green chips; missing fields become red chips, carried into the report as
   flagged gaps.

## Interaction notes

- RTL-first: logical properties everywhere; charts are LTR islands
  (`direction="ltr"` on the SVG) with RTL labels/tooltips.
- States designed: active tab, selected list item ↔ map pin, hover tooltip on
  trend charts, toggled filters, two-state generate flows (broker), range
  switchers (admin).
- Degraded mode (LLM down): answer cards are replaced by the deterministic
  table + "מצב מוגבל" banner; everything else on these screens already works
  without the model.

## Screen inventory (all designed — 14 artboards, 3 canvas pages)

- **מסכי ליבה**: home · buyer search+map/heatmap · neighborhood page · seller
  pricing memo · broker comps report · admin dashboard (incl. per-source dataset
  management: deals/settlements/population rows, update ⇒ full recompute ⇒
  atomic in-memory swap, previous store kept on failure).
- **פרסונות נוספות + חברה**: yazamim (flip screener / equity radar / portfolio
  tabs) · mortgage advisors (client workbench with the Oranit-60% budget demo /
  refinancing radar / crowd-maintained bank×area matrix) · profile (saved
  searches with alert toggles, watchlist, stored-data card, account deletion) ·
  products · about · contact.
- **מובייל** (390px, 9 screens — every core feature): home · search (floating
  map/heatmap bottom-sheet button) · neighborhood · seller memo · broker comps ·
  yazamim screener · advisors workbench (incl. the Oranit-60% budget row + refi
  radar digest) · profile · admin (alert-first: tiles, scraper warning, source
  updates, key rotation). Company pages reuse the single-column flow.

## Still to design (later passes)

- Empty/first-run and error states beyond the degraded-mode banner; Arabic RTL
  and LTR-locale QA pass; company pages in the other six locales.
