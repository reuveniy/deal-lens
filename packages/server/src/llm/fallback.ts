import type { QuerySpec } from '@deallens/shared';

/**
 * Deterministic fallback compiler (מצב מוגבל): keyword-parses a Hebrew
 * question into a QuerySpec when the LLM is unavailable or failed. Coarse by
 * design — it keeps the site answering with real data, never guessing.
 */
export function fallbackCompile(question: string, cities: string[]): QuerySpec {
  const spec: QuerySpec = {};
  const q = question.replace(/[‎‏]/g, ' ');

  // longest city name first so "תל אביב-יפו" wins over a hypothetical "תל"
  for (const city of [...cities].sort((a, b) => b.length - a.length)) {
    if (q.includes(city) || q.includes(city.replace(/-/g, ' '))) {
      spec.city = city;
      break;
    }
  }

  const rooms = q.match(/(\d+(?:\.\d+)?)\s*חדרים|(\d+(?:\.\d+)?)\s*חד'/);
  if (rooms) {
    const n = Number(rooms[1] ?? rooms[2]);
    if (Number.isFinite(n)) {
      spec.rooms_min = n;
      spec.rooms_max = n;
    }
  }

  const millions = q.match(/עד\s+(\d+(?:\.\d+)?)\s*מיליון/);
  if (millions) spec.price_max = Math.round(Number(millions[1]) * 1_000_000);

  if (/ממ"?ד/.test(q)) spec.has_safe_room = true;
  if (q.includes('מעלית')) spec.has_elevator = true;
  if (q.includes('חניה') || q.includes('חנייה')) spec.has_parking = true;
  if (q.includes('מרפסת')) spec.has_balcony = true;

  if (q.includes('בשנה האחרונה') || q.includes('השנה האחרונה')) spec.months_back = 12;
  else if (q.includes('בחצי השנה')) spec.months_back = 6;

  if (q.includes('דורש שיפוץ')) spec.condition = 'דורש שיפוץ';
  else if (q.includes('משופץ')) spec.condition = 'משופץ';

  if (q.includes('פנטהאוז')) spec.property_type = 'פנטהאוז';
  else if (q.includes('דירת גן')) spec.property_type = 'דירת גן';
  else if (q.includes('בית פרטי') || q.includes('קוטג')) spec.property_type = 'בית פרטי';

  return spec;
}
