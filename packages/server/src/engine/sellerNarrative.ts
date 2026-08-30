import type { RenovationResult, RetrospectiveResult } from '@deallens/shared';
import type { Locale } from './localize.ts';

// Deterministic, templated seller narratives — no LLM. Conditionals shape the
// wording (trend direction, uplift depth) from the engine's own numbers, so they
// cost no tokens and can never invent a figure. Language follows the locale.
// `city` is passed already localized (Latin name for the English UI).

const nis = (n: number, locale: Locale) =>
  `${Math.round(n).toLocaleString(locale === 'en' ? 'en-US' : 'he-IL')} ₪`;
const ppsqm = (n: number, locale: Locale) => `${nis(n, locale)}/${locale === 'en' ? 'sqm' : 'מ"ר'}`;
const num = (n: number, locale: Locale) => n.toLocaleString(locale === 'en' ? 'en-US' : 'he-IL');
const signedPct = (n: number, locale: Locale) =>
  `${n > 0 ? '+' : ''}${n.toLocaleString(locale === 'en' ? 'en-US' : 'he-IL')}%`;

/** Yearly-retrospective narrative (#9). Returns null when the trend refuses. */
export function retroNarrative(
  r: RetrospectiveResult,
  locale: Locale,
  city: string,
): string | null {
  if (
    !r.enoughData ||
    r.firstYear === null ||
    r.lastYear === null ||
    r.firstPpsqm === null ||
    r.lastPpsqm === null ||
    r.changePct === null ||
    r.direction === null
  ) {
    return null;
  }
  const he = locale !== 'en';
  const lastYearRow = r.years.find((y) => y.year === r.lastYear);
  const lastVolume = lastYearRow?.deals ?? 0;

  const dirWord = he
    ? r.direction === 'rising'
      ? 'עלה'
      : r.direction === 'falling'
        ? 'ירד'
        : 'נותר יציב'
    : r.direction === 'rising'
      ? 'rose'
      : r.direction === 'falling'
        ? 'fell'
        : 'held roughly flat';

  const lines: string[] = [];

  // 1) Trend line across the counted span.
  lines.push(
    he
      ? `ב${city}, בין ${r.firstYear} ל-${r.lastYear}, חציון ה-₪/מ"ר ${dirWord} מ-${ppsqm(r.firstPpsqm, locale)} ל-${ppsqm(r.lastPpsqm, locale)} — שינוי של ${signedPct(r.changePct, locale)}.`
      : `In ${city}, between ${r.firstYear} and ${r.lastYear}, the median ₪/sqm ${dirWord} from ${ppsqm(r.firstPpsqm, locale)} to ${ppsqm(r.lastPpsqm, locale)} — a ${signedPct(r.changePct, locale)} change.`,
  );

  // 2) Volume line.
  lines.push(
    he
      ? `• נפח: ${num(lastVolume, locale)} עסקאות ב-${r.lastYear}, ${num(r.totalDeals, locale)} בסך הכול על פני ${num(r.countedYears, locale)} שנים שנמדדו.`
      : `• Volume: ${num(lastVolume, locale)} deals in ${r.lastYear}, ${num(r.totalDeals, locale)} in total across ${num(r.countedYears, locale)} measured years.`,
  );

  // 3) Peak, when it isn't the last year.
  if (r.peakYear !== null && r.peakYear !== r.lastYear) {
    lines.push(
      he
        ? `• שיא החציון נרשם ב-${r.peakYear}, לא בשנה האחרונה — כדאי לתמחר לפי הרמה העדכנית ולא לפי השיא.`
        : `• The median peaked in ${r.peakYear}, not the latest year — price to the current level, not the peak.`,
    );
  }

  // 4) Interpretation, by direction.
  lines.push(
    he
      ? r.direction === 'rising'
        ? '• מגמה עולה — רוח גבית למוכר; תמחור סביב החציון העדכני סביר, עם מקום למשא-ומתן כלפי מעלה.'
        : r.direction === 'falling'
          ? '• מגמה יורדת — תמחרו זהיר לפי החציון העדכני, לא לפי מחירי העבר.'
          : '• שוק יציב יחסית — פחות תנודתיות; תמחור לפי החציון העדכני.'
      : r.direction === 'rising'
        ? '• Rising trend — a tailwind for the seller; pricing around the current median is reasonable, with upside room to negotiate.'
        : r.direction === 'falling'
          ? '• Falling trend — price cautiously to the current median, not to past highs.'
          : '• A relatively stable market — less volatility; price to the current median.',
  );

  // 5) Honesty boundary.
  lines.push(
    he
      ? '• ההשוואה בין שנים לפי חציונים; שנים דלות (מתחת ל-5 עסקאות) לא נכללו בקו המגמה.'
      : '• Year-over-year is compared on medians; thin years (under 5 deals) are excluded from the trend line.',
  );

  return lines.join('\n');
}

/** Renovation-arbitrage narrative (#13). Returns null when a cohort is thin. */
export function renovationNarrative(
  r: RenovationResult,
  locale: Locale,
  city: string,
): string | null {
  if (
    !r.enoughData ||
    r.renovatedMedianPpsqm === null ||
    r.unrenovatedMedianPpsqm === null ||
    r.upliftPpsqm === null ||
    r.upliftPct === null
  ) {
    return null;
  }
  const he = locale !== 'en';
  const roomsPhrase =
    r.rooms !== null
      ? he
        ? ` בדירות ${num(r.rooms, locale)} חדרים`
        : ` for ${num(r.rooms, locale)}-room homes`
      : '';
  const strong = r.upliftPct >= 15;
  const thin = r.upliftPct < 5;

  const lines: string[] = [];

  // 1) The core gap.
  lines.push(
    he
      ? `ב${city}${roomsPhrase}, דירה משופצת או חדשה מקבלן נסחרת בחציון ${ppsqm(r.renovatedMedianPpsqm, locale)} לעומת ${ppsqm(r.unrenovatedMedianPpsqm, locale)} ללא שיפוץ — פער של ${ppsqm(r.upliftPpsqm, locale)} (${signedPct(r.upliftPct, locale)}).`
      : `In ${city}${roomsPhrase}, a renovated or newly built home trades at a median ${ppsqm(r.renovatedMedianPpsqm, locale)} versus ${ppsqm(r.unrenovatedMedianPpsqm, locale)} unrenovated — a gap of ${ppsqm(r.upliftPpsqm, locale)} (${signedPct(r.upliftPct, locale)}).`,
  );

  // 2) Translate to ₪ on a typical home.
  if (r.exampleUplift !== null && r.medianSize !== null) {
    lines.push(
      he
        ? `• על דירה טיפוסית בגודל ${num(r.medianSize, locale)} מ"ר, הפער מסתכם בכ-${nis(r.exampleUplift, locale)} בשווי.`
        : `• On a typical ${num(r.medianSize, locale)} sqm home, that gap works out to about ${nis(r.exampleUplift, locale)} in value.`,
    );
  }

  // 3) Sample sizes (trust).
  lines.push(
    he
      ? `• מבוסס על ${num(r.renovatedCount, locale)} עסקאות משופצות מול ${num(r.unrenovatedCount, locale)} לא-משופצות.`
      : `• Based on ${num(r.renovatedCount, locale)} renovated deals versus ${num(r.unrenovatedCount, locale)} unrenovated.`,
  );

  // 4) Interpretation, by uplift depth.
  lines.push(
    he
      ? strong
        ? '• הפרמיה משמעותית — שיפוץ עשוי להשתלם, בכפוף לעלות בפועל.'
        : thin
          ? '• הפער קטן — שיפוץ לא בהכרח מחזיר את עלותו כאן; שקלו למכור כפי שהנכס.'
          : '• פרמיה מתונה — שיפוץ ממוקד עשוי לצמצם את הפער, לא בהכרח לסגור אותו.'
      : strong
        ? '• A meaningful premium — renovation may pay off, subject to actual cost.'
        : thin
          ? '• A small gap — renovation may not recoup its cost here; consider selling as-is.'
          : '• A moderate premium — a focused renovation may narrow the gap, not necessarily close it.',
  );

  // 5) Honesty boundary.
  lines.push(
    he
      ? '• הפער משקף מצב הנכס לצד גורמים נוספים (גיל בניין, מיקום); אינו הבטחת תשואה על שיפוץ.'
      : '• The gap reflects condition alongside other factors (building age, location); it is not a guaranteed return on renovation.',
  );

  return lines.join('\n');
}
