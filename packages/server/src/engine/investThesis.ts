import type { FlipOpportunity } from '@deallens/shared';

// Deterministic, templated investment thesis — no LLM. Conditionals shape the
// wording (discount depth, ROI band, resale benchmark, main risk) the way the
// model's prompt would, but from the engine's own numbers, so it costs no
// tokens and can never invent a figure. Language follows the locale.

const nis = (n: number, locale: 'he' | 'en') =>
  `${Math.round(n).toLocaleString(locale === 'en' ? 'en-US' : 'he-IL')} ₪`;
const ppsqm = (n: number, locale: 'he' | 'en') =>
  `${nis(n, locale)}/${locale === 'en' ? 'sqm' : 'מ"ר'}`;

export function flipThesis(o: FlipOpportunity, locale: 'he' | 'en'): string {
  const he = locale !== 'en';
  const d = o.deal;
  const where = [d.city, d.neighborhood].filter(Boolean).join(he ? ', ' : ', ');
  const roomsSize = he
    ? `${d.rooms ?? '—'} חד׳, ${d.size_sqm ?? '—'} מ"ר`
    : `${d.rooms ?? '—'} rooms, ${d.size_sqm ?? '—'} sqm`;
  const comp = o.comps[0];

  // Depth-of-discount wording.
  const deep = o.discountPct >= 20;
  const roiStrong = o.roiPct >= 20;
  const roiThin = o.roiPct < 8;

  const lines: string[] = [];

  // 1) Opportunity line.
  lines.push(
    he
      ? `${where} · ${roomsSize} נמכרה ב-${nis(d.price_nis ?? 0, locale)} — כ-${o.discountPct}% מתחת לחציון האזור (${ppsqm(o.areaMedianPpsqm, locale)}).`
      : `${where} · ${roomsSize} sold for ${nis(d.price_nis ?? 0, locale)} — about ${o.discountPct}% below the area median (${ppsqm(o.areaMedianPpsqm, locale)}).`,
  );

  // 2) Renovate-to-resale logic.
  lines.push(
    he
      ? `• לאחר שיפוץ בעלות מוערכת ${nis(o.renovationCost, locale)}, שווי המכירה המוערך הוא ${nis(o.estResaleValue, locale)} (יעד ${ppsqm(o.targetPpsqm, locale)}${o.renovatedMedianPpsqm ? `, לפי חציון הנכסים המשופצים באזור` : ``}).`
      : `• After an estimated ${nis(o.renovationCost, locale)} renovation, the estimated resale value is ${nis(o.estResaleValue, locale)} (target ${ppsqm(o.targetPpsqm, locale)}${o.renovatedMedianPpsqm ? `, from the area's renovated-cohort median` : ``}).`,
  );

  // 3) Profit / ROI line, tone by ROI band.
  const roiTone = he
    ? roiStrong
      ? 'תשואה אטרקטיבית'
      : roiThin
        ? 'תשואה דקה'
        : 'תשואה סבירה'
    : roiStrong
      ? 'an attractive return'
      : roiThin
        ? 'a thin return'
        : 'a reasonable return';
  lines.push(
    he
      ? `• רווח גולמי מוערך ${nis(o.estProfit, locale)} אחרי עלויות עסקה ${nis(o.transactionCosts, locale)} — ${roiTone} של כ-${o.roiPct}% (ברוטו, לפני מימון ומיסוי).`
      : `• Estimated gross profit ${nis(o.estProfit, locale)} after ${nis(o.transactionCosts, locale)} transaction costs — ${roiTone} of about ${o.roiPct}% (gross, before financing and tax).`,
  );

  // 4) Comparable citation.
  if (comp) {
    lines.push(
      he
        ? `• השוו לעסקה ${comp.deal_id} (${comp.rooms ?? '—'} חד׳, ${comp.size_sqm ?? '—'} מ"ר) שנסגרה ב-${nis(comp.price_nis ?? 0, locale)}.`
        : `• Compare with deal ${comp.deal_id} (${comp.rooms ?? '—'} rooms, ${comp.size_sqm ?? '—'} sqm) closed at ${nis(comp.price_nis ?? 0, locale)}.`,
    );
  }

  // 5) Main risk, conditional on how aggressive the discount looks.
  lines.push(
    he
      ? deep
        ? `• סיכון עיקרי: ההנחה חריגה (${o.discountPct}%) — ודאו שאין מצב מיוחד (מכירה חלקית, מצב פיזי, זכויות) שמסביר את המחיר.`
        : `• סיכון עיקרי: עלות שיפוץ בפועל ומחיר המכירה תלויים בשוק בעת המכירה; המספרים הם הערכה מחציוני האזור, לא הבטחה.`
      : deep
        ? `• Main risk: the discount is unusually deep (${o.discountPct}%) — check for a special situation (partial sale, condition, rights) behind the price.`
        : `• Main risk: actual renovation cost and resale price depend on the market at exit; the figures are estimates from area medians, not a promise.`,
  );

  return lines.join('\n');
}
