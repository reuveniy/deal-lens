# Site copy — authored master (he + en)

Source of truth for the company-shell content. Hebrew is the native, binding copy;
English is the translation master for the other locales (ar/zh/hi/es/fr are
generated from it at build and reviewed). Components consume these strings via the
i18n layer — never hardcode copy in components.

Brand token: `BRAND` = DealLens / דיל־לנס (working title — single-point rename).
Contact email/domain are placeholders until §9.1 (name + domain) is closed.

---

## Home (/)

### Hero
**he:**
> # כל עסקת נדל"ן שנסגרה. כל מה שהיא יכולה ללמד אתכם.
> דיל־לנס הופכת את מאגר העסקאות הסגורות של ישראל למודיעין נדל"ן אמיתי:
> שאלו שאלה בעברית חופשית — וקבלו תשובה שמגובה בעסקאות אמיתיות, עם המספרים
> והמקורות על השולחן. בלי הערכות באוויר, בלי סיפורים.
>
> [חפשו עסקה] [מה שווה הדירה שלי?]

**en:**
> # Every closed real-estate deal. Everything it can teach you.
> DealLens turns Israel's closed-transaction records into real market
> intelligence: ask a question in plain language — get an answer backed by
> actual deals, numbers and sources on the table. No hand-waving estimates,
> no stories.
>
> [Search deals] [What's my home worth?]

### Persona cards
**he:**
- **לקונים** — כמה באמת שילמו על דירה כמו שאתם מחפשים? בדקו מחירי סגירה,
  קבלו תסריט משא-ומתן מבוסס נתונים, וגלו מה התקציב שלכם קונה בכל שכונה. → /buy
- **למוכרים** — הערכת שווי מבוססת עסקאות אמיתיות, עם טווח ביטחון הוגן
  ומזכר תמחור שתוכלו להראות לכל קונה. → /sell
- **למתווכים** — דו"ח השוואות (קומפס) מקצועי בשניות, מנוסח ומגובה
  בעסקאות מזוהות. → /brokers

**en:**
- **Buyers** — What did people actually pay for the home you want? Closing
  prices, a data-backed negotiation brief, and what your budget really buys in
  every neighborhood. → /buy
- **Sellers** — A valuation built on real closed deals, an honest confidence
  range, and a pricing memo you can show any buyer. → /sell
- **Brokers** — A professional comps report in seconds, written up and backed
  by identified transactions. → /brokers

### Market pulse strip (live numbers from the store — placeholders here)
**he:** `{deals}` עסקאות במאגר · `{cities}` יישובים · עודכן `{last_refresh}`
**en:** `{deals}` deals indexed · `{cities}` localities · updated `{last_refresh}`

### Trust section
**he:**
> ## אצלנו אין "בערך"
> כל מספר שתראו באתר מקושר לעסקאות אמיתיות ממקורות רשמיים — רשות המסים
> ומאגרי מידע ממשלתיים. כשאין לנו מספיק נתונים כדי לענות באחריות, נגיד את
> זה במפורש. זו לא חולשה; זו השיטה.

**en:**
> ## We don't do "roughly"
> Every number on this site links to real transactions from official sources —
> the Israel Tax Authority and government open data. When we don't have enough
> data to answer responsibly, we say so explicitly. That's not a weakness;
> it's the method.

---

## Products (/products)

### Intro
**he:**
> # מוצר אחד, ארבעה קהלים
> אותו מנוע — מאגר עסקאות סגורות, מודל הערכה, ושכבת בינה שמסבירה — משרת
> קונים, מוכרים, מתווכים וצוותי דאטה. בחרו את הצד שלכם בעסקה.

**en:**
> # One engine, four audiences
> The same core — closed-deal records, a valuation model, and an intelligence
> layer that explains itself — serves buyers, sellers, brokers and data teams.
> Pick your side of the deal.

### For buyers — "קונים בעיניים פקוחות" / "Buy with your eyes open"
**he:**
- **שאל את העסקאות** — שאלה חופשית בעברית (או בכל שפה), תשובה מגובה בעסקאות.
- **דפי שכונה** — מחירים, מגמות ותמהיל עסקאות לכל שכונה, מעודכן עם כל רענון נתונים.
- **יועץ המשכנתא** — הכנסה + הון עצמי → אילו דירות באמת בתקציב, לפי כללי
  בנק ישראל ומדיניות המימון של הבנקים לפי אזור.
- **תיק משא-ומתן** — כמה שילמו על דירות דומות, ומה זה אומר על המחיר המבוקש.

**en:**
- **Ask the deals** — a free-form question in any language, answered from real
  closed transactions.
- **Neighborhood pages** — prices, trends and deal mix per neighborhood,
  refreshed with every data update.
- **Mortgage advisor** — income + savings → which homes truly fit your budget,
  under Bank of Israel rules and each bank's area-based financing policy.
- **Negotiation brief** — what comparable homes closed for, and what that says
  about the asking price.

### For sellers — "תמחור שאפשר להגן עליו" / "Pricing you can defend"
**he:**
- **מזכר תמחור** — הערכת שווי עם טווח ביטחון, מנומקת עסקה-עסקה.
- **דו"ח שוק שנתי** — לאן השוק שלכם זז, לפני שאתם קובעים מחיר.
- **שיפוץ או מכירה כמו שזה** — מה פער המחירים בשכונה שלכם אומר על ההחלטה.

**en:**
- **Pricing memo** — a valuation with a confidence range, argued deal by deal.
- **Yearly market report** — where your market moved, before you set a price.
- **Renovate or sell as-is** — what your neighborhood's price gap says about
  the decision.

### For brokers — "המומחיות שלכם, בקצב של מכונה" / "Your expertise, at machine speed"
**he:**
- **דו"ח קומפס** — תיאור נכס חופשי → דו"ח השוואות מקצועי עם עסקאות מזוהות.
- **מודעות בלי הגזמות** — טקסט שיווקי שכל טענה בו ניתנת לאימות מול הנתונים.
- **DealLens API** — אותו מנוע, ב-JSON, למערכות שלכם (בקרוב).

**en:**
- **Comps report** — a free-text property description → a professional
  comparables report with identified deals.
- **Ads without overreach** — listing copy where every claim is verifiable
  against the data.
- **DealLens API** — the same engine, as JSON, for your systems (coming soon).

### For data teams — "השכבה שמנקה את השוק" / "The layer that cleans the market"
**he:**
- **בקרת איכות נתונים** — זיהוי וסיווג חריגות במאגרי עסקאות.
- **מוניטין לכל עסקה** — אימות מקורות והצלבת דיווחים.

**en:**
- **Data quality control** — detect and classify anomalies in deal databases.
- **A reputation for every record** — source verification and report
  cross-checking.

---

## About (/about — מי אנחנו)

**he:**
> # מי אנחנו
> דיל־לנס נולדה מתסכול פשוט: בשוק הנדל"ן הישראלי כולם מדברים על מחירים,
> וכמעט אף אחד לא מדבר מהנתונים. עסקאות הסגירה — המידע האמין ביותר שקיים —
> קבורות במאגרים ממשלתיים שקשה לחפש בהם, קל לצטט מהם חצאי אמיתות, ואי אפשר
> לשאול אותם שאלה פשוטה.
>
> בנינו את דיל־לנס כדי לשנות את זה. אנחנו אוספים את עסקאות האמת ממקורות
> רשמיים, מנקים ומאמתים אותן, ומעמידים מעליהן שכבת בינה שיודעת לענות —
> אבל רק ממה שבאמת כתוב בנתונים.
>
> ## העקרונות שלנו
> 1. **הנתונים קודמים לדעה.** כל תשובה נשענת על עסקאות מזוהות, עם קישור.
> 2. **"לא יודע" היא תשובה לגיטימית.** כשאין מספיק נתונים — אומרים.
> 3. **שקיפות מקורות.** דיווח רשות המסים אינו שווה לדיווח מתווך, ואנחנו
>    מציגים את ההבדל.
> 4. **נגישות אמיתית.** בעברית, בערבית ובעוד חמש שפות; קריא, מהיר, ונגיש
>    לפי התקן.
>
> ## הצוות
> דיל־לנס פועלת מתל אביב על ידי צוות קטן של מהנדסי תוכנה ואנשי דאטה
> שמאמינים ששקיפות בשוק הדיור היא תשתית, לא מותרות. את המוצר מוביל
> **יוסף ראובני**, מהנדס תוכנה ותיק בתחומי הדאטה והתשתיות.

**en:**
> # Who we are
> DealLens was born from a simple frustration: in Israel's housing market
> everyone talks about prices, and almost nobody talks from the data. Closing
> transactions — the most reliable information there is — sit buried in
> government databases that are hard to search, easy to half-quote, and
> impossible to ask a simple question.
>
> We built DealLens to change that. We collect the ground-truth deals from
> official sources, clean and verify them, and put an intelligence layer on
> top that can answer — but only from what the data actually says.
>
> ## Our principles
> 1. **Data before opinion.** Every answer stands on identified deals, linked.
> 2. **"We don't know" is a legitimate answer.** Not enough data — we say so.
> 3. **Source transparency.** A tax-authority record is not a broker's report,
>    and we show the difference.
> 4. **Real accessibility.** Hebrew, Arabic and five more languages; readable,
>    fast, and standards-compliant.
>
> ## The team
> DealLens operates from Tel Aviv — a small team of software and data
> engineers who believe housing-market transparency is infrastructure, not a
> luxury. The product is led by **Yoseph Reuveni**, a veteran software
> engineer in data and infrastructure.

---

## Contact (/contact — צור קשר)

**he:**
> # דברו איתנו
> יש שאלה על הנתונים? מצאתם טעות? רוצים גישה ל-API למתווכים?
> נשמח לשמוע.
>
> - טופס יצירת קשר (שם, אימייל, נושא: כללי / נתונים / API / נגישות, הודעה)
> - דוא"ל: `contact@{domain-tbd}`
> - תל אביב, ישראל
>
> אנחנו עונים בדרך כלל תוך יום-יומיים.

**en:**
> # Talk to us
> A question about the data? Found an error? Want broker-API access?
> We'd love to hear from you.
>
> - Contact form (name, email, topic: general / data / API / accessibility, message)
> - Email: `contact@{domain-tbd}`
> - Tel Aviv, Israel
>
> We usually reply within a day or two.

Form validation: name 2–100 chars; valid email; message 10–2000 chars; topic from
the fixed list; honeypot field + the site's standard rate limits. Submissions go
to the JSON inbox on the volume and surface in /admin.

---

## Footer

**he:** מוצרים · מי אנחנו · צור קשר · תנאי שימוש · פרטיות · הצהרת נגישות ·
מקורות המידע · © {year} דיל־לנס

**en:** Products · Who we are · Contact · Terms · Privacy · Accessibility ·
Data sources · © {year} DealLens

### Data-sources credit
**he:** הנתונים באתר מבוססים על מידע פומבי של רשות המסים (באמצעות nadlan.gov.il)
ומאגרי data.gov.il. דיל־לנס אינה קשורה לגופים אלה.
**en:** Data on this site is based on public records of the Israel Tax Authority
(via nadlan.gov.il) and data.gov.il datasets. DealLens is not affiliated with
these bodies.

---

## Legal pages (summaries — full text authored at build)

### Terms of use (תנאי שימוש) — key clauses
- The service provides information, not investment/legal/appraisal advice;
  decisions remain the user's.
- Data originates from public records and may contain source errors; we surface
  and classify anomalies but do not warrant completeness.
- Automated bulk extraction of the dataset is prohibited (ties to the
  anti-scraping policy).
- The broker API has its own commercial terms (Phase 3).

### Privacy (פרטיות) — the honest short version
- No third-party trackers, no ad pixels, no analytics scripts. Traffic
  measurement is aggregate and self-hosted.
- Contact-form details are used only to reply.
- Sign-in is optional and via Google only. If you sign in we store your email,
  name and Google identifier — nothing else from your account — to keep your
  saved searches, alerts and reports. Delete your account from your profile page
  and it's all gone.
- A session cookie exists for language preference, sign-in, and abuse
  protection; that's it.

### Accessibility statement (הצהרת נגישות)
- Target: WCAG 2.1 AA (Israeli תקן ישראלי 5568). Automated checks run on every
  change, in both text directions; the site is fully keyboard-navigable.
- Found an accessibility issue? Contact us (topic: נגישות) — we treat it as a bug,
  not feedback.
