import type { CompsAttributes, QuerySpec } from '@deallens/shared';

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

/**
 * Deterministic fallback for the broker comps report (מצב מוגבל): keyword-parse
 * a property DESCRIPTION into subject attributes when the LLM is unavailable.
 * Extracts point values (single rooms / size), not ranges — the comps engine
 * ranks candidates by nearness to this subject. Coarse by design.
 */
export function fallbackCompileComps(description: string, cities: string[]): CompsAttributes {
  const spec: CompsAttributes = {};
  const q = description.replace(/[‎‏]/g, ' ');

  for (const city of [...cities].sort((a, b) => b.length - a.length)) {
    if (q.includes(city) || q.includes(city.replace(/-/g, ' '))) {
      spec.city = city;
      break;
    }
  }

  const rooms = q.match(/(\d+(?:\.\d+)?)\s*חדרים|(\d+(?:\.\d+)?)\s*חד'/);
  if (rooms) {
    const n = Number(rooms[1] ?? rooms[2]);
    if (Number.isFinite(n) && n >= 0 && n <= 20) spec.rooms = n;
  }

  const size = q.match(/(\d{2,4})\s*(?:מ"ר|מ״ר|מטר|מ׳|sqm|sq\.?m)/i);
  if (size) {
    const n = Math.round(Number(size[1]));
    if (Number.isFinite(n) && n >= 5 && n <= 2000) spec.size_sqm = n;
  }

  const year = q.match(/(?:נבנה|משנת|שנת בנייה|שנת בניה)\D{0,6}(\d{4})/);
  if (year) {
    const n = Number(year[1]);
    if (n >= 1800 && n <= 2100) spec.year_built = n;
  }

  if (/ממ"?ד/.test(q)) spec.has_safe_room = true;
  if (q.includes('מעלית')) spec.has_elevator = true;
  if (q.includes('חניה') || q.includes('חנייה')) spec.has_parking = true;
  if (q.includes('מרפסת')) spec.has_balcony = true;

  if (q.includes('דורש שיפוץ')) spec.condition = 'דורש שיפוץ';
  else if (q.includes('משופץ')) spec.condition = 'משופץ';
  else if (q.includes('חדש מקבלן')) spec.condition = 'חדש מקבלן';

  if (q.includes('פנטהאוז')) spec.property_type = 'פנטהאוז';
  else if (q.includes('דירת גן')) spec.property_type = 'דירת גן';
  else if (q.includes('דירת גג')) spec.property_type = 'דירת גג';
  else if (q.includes('דופלקס')) spec.property_type = 'דופלקס';
  else if (q.includes('בית פרטי') || q.includes('קוטג')) spec.property_type = 'בית פרטי';
  else if (q.includes('דירה')) spec.property_type = 'דירה';

  return spec;
}
