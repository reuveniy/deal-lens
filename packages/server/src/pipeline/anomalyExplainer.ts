import type { AnomalyClassification } from '@deallens/shared';

// Anomaly explainer (#5) — deterministic, templated classifier. No LLM: the
// classification of a known auditor rule is fixed, so it is a static map from
// anomaly type -> verdict + rationale, and can never invent a figure or cost a
// token (the count already lives on the DataQualityItem). This mirrors the
// templated-narration approach of engine/investThesis.ts, applied to admin.
//
// Every anomaly TYPE madlanQuality (pipeline/sources.ts) can emit MUST have an
// entry here — anomaly.test.ts asserts full coverage.

interface AnomalyExplanation {
  classification: AnomalyClassification;
  /** canonical Hebrew rationale + suggested handling (product default locale) */
  reasoning: string;
}

const EXPLANATIONS: Record<string, AnomalyExplanation> = {
  empty_deal_id: {
    classification: 'needs_human',
    reasoning:
      'שורה ללא deal_id לא ניתנת למפתוח או לזיהוי כפילות — ייתכן שזו עסקה אמיתית שחסר לה מזהה. מומלץ שאדם יבדוק את המקור לפני החלטה.',
  },
  duplicate_deal_id: {
    classification: 'error',
    reasoning:
      'אותו deal_id מופיע ביותר משורה אחת — שגיאת נתונים. שכבת הניקוי בזיכרון מסירה את הכפילויות בטעינה, כך שהחנות שומרת רשומה אחת בלבד לכל מזהה.',
  },
  exact_duplicate_rows: {
    classification: 'error',
    reasoning:
      'שורות זהות במדויק — שכפול בייצוא המקור. הניקוי מסיר כפילויות מלאות בטעינה, ולכן אין לכך השפעה על הסטטיסטיקות.',
  },
  empty_city: {
    classification: 'needs_human',
    reasoning:
      'חלק מהשורות חסרות עיר. ייתכן שזה לגיטימי (רשומה חלקית מהמקור) וייתכן שזו שגיאת המרה — שווה בדיקה אנושית לפני שמייחסים לעיר כלשהי.',
  },
  non_boolean_flags: {
    classification: 'plausible_edge_case',
    reasoning:
      'עמודות has_* מכילות סמנים לא-בוליאניים (כן/לא, ריק, nan). המקור משתמש בערכים חופשיים; הטעינה ממירה אותם לבוליאני או ל-null, כך שאין צורך בהתערבות.',
  },
  unparseable_dates: {
    classification: 'plausible_edge_case',
    reasoning:
      'חלק מהתאריכים אינם ניתנים לפענוח בפורמט צפוי. לרוב מדובר בשדות ריקים או בפורמט חלופי; הטעינה מותירה אותם כ-null ומדללת שדה זה בלבד לאותה שורה.',
  },
  unparseable_prices: {
    classification: 'plausible_edge_case',
    reasoning:
      'חלק מהמחירים אינם ניתנים לפענוח. חלק מההעברות (מתנות, ירושות, פיצולים) מדווחות ללא מחיר — ערך חסר לגיטימי; הטעינה מותירה אותם כ-null ולא כולל אותם בחציונים.',
  },
};

const FALLBACK: AnomalyExplanation = {
  classification: 'needs_human',
  reasoning: 'סוג חריגה לא מזוהה — נדרשת בדיקה אנושית.',
};

/** All anomaly types the classifier recognizes (kept in sync with madlanQuality). */
export const ANOMALY_TYPES = Object.keys(EXPLANATIONS);

/**
 * Deterministic classification for one anomaly type. `count` is accepted so the
 * classifier stays parameterized by the anomaly's magnitude, though the current
 * rationale strings are static per type (the count is shown alongside in the UI).
 */
export function explainAnomaly(
  id: string,
  _count: number,
): { classification: AnomalyClassification; reasoning: string } {
  return EXPLANATIONS[id] ?? FALLBACK;
}
