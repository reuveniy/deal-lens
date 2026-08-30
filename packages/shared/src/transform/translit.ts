/**
 * Best-effort Hebrew→Latin transliteration for data with no authoritative
 * English form (street and neighborhood names). Cities use the official Latin
 * names from the settlements table instead — this is only a fallback so the
 * English UI is fully Latin-script, clearly not an official romanization.
 */
const MAP: Record<string, string> = {
  א: 'a',
  ב: 'b',
  ג: 'g',
  ד: 'd',
  ה: 'h',
  ו: 'v',
  ז: 'z',
  ח: 'ch',
  ט: 't',
  י: 'y',
  כ: 'k',
  ך: 'k',
  ל: 'l',
  מ: 'm',
  ם: 'm',
  נ: 'n',
  ן: 'n',
  ס: 's',
  ע: '',
  פ: 'p',
  ף: 'f',
  צ: 'tz',
  ץ: 'tz',
  ק: 'k',
  ר: 'r',
  ש: 'sh',
  ת: 't',
};

const titleCase = (s: string): string => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());

// Known small enums get proper English, not transliteration.
const PROPERTY_TYPE_EN: Record<string, string> = {
  דירה: 'Apartment',
  'דירת גן': 'Garden apartment',
  'דירת גג': 'Penthouse (roof)',
  דופלקס: 'Duplex',
  פנטהאוז: 'Penthouse',
  'בית פרטי': 'Private house',
  חנות: 'Shop',
  משרד: 'Office',
  חניה: 'Parking',
  מחסנים: 'Storage',
};
const CONDITION_EN: Record<string, string> = {
  'חדש מקבלן': 'New from developer',
  משופץ: 'Renovated',
  שמור: 'Well kept',
  'במצב טוב': 'Good condition',
  'דורש שיפוץ': 'Needs renovation',
};
const SOURCE_EN: Record<string, string> = {
  'רשות המסים': 'Tax Authority',
  מתווך: 'Broker',
  'בעל נכס': 'Owner',
};

export function translateEnum(
  value: string | null,
  kind: 'property_type' | 'condition' | 'source',
): string | null {
  if (value === null) return null;
  const map =
    kind === 'property_type' ? PROPERTY_TYPE_EN : kind === 'condition' ? CONDITION_EN : SOURCE_EN;
  return map[value] ?? transliterate(value);
}

export function transliterate(text: string | null): string | null {
  if (text === null) return null;
  let out = '';
  for (const ch of text) {
    if (ch in MAP) out += MAP[ch];
    else if (/[0-9]/.test(ch)) out += ch;
    else if (ch === ' ' || ch === '-' || ch === "'" || ch === '"') out += ch === '"' ? '' : ch;
    else out += ch; // keep Latin letters / punctuation as-is
  }
  const cleaned = out.replace(/\s+/g, ' ').trim();
  return cleaned === '' ? text : titleCase(cleaned);
}

/** Official Latin city name if known, else transliteration. */
export function latinCity(
  hebrew: string | null,
  cityEn: ReadonlyMap<string, string>,
): string | null {
  if (hebrew === null) return null;
  return cityEn.get(hebrew) ?? transliterate(hebrew);
}
