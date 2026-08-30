import type { ListingInput, ListingResult } from '@deallens/shared';
import type { DealStore } from './store.ts';

// Deterministic, templated marketing-listing writer (#10) — no LLM. Conditionals
// per attribute shape the wording the way a model would, but ONLY from the values
// the broker supplied, so it costs no tokens and can never invent a feature. An
// amenity is mentioned exactly when its flag is `true`; `false` or absent means it
// is never mentioned at all (never negated into a selling point). Unknown
// attributes are simply omitted. Language follows the locale.

type Locale = 'he' | 'en';

const nis = (n: number, locale: Locale) =>
  `${Math.round(n).toLocaleString(locale === 'en' ? 'en-US' : 'he-IL')} ₪`;
const ppsqm = (n: number, locale: Locale) => `${nis(n, locale)}/${locale === 'en' ? 'sqm' : 'מ"ר'}`;

// Canonical property-type nouns (data is Hebrew at the source). Unknown types fall
// back to a generic noun so we never assert a type we weren't given.
const HE_TYPE: Record<string, string> = {
  דירה: 'דירה',
  'דירת גן': 'דירת גן',
  'דירת גג': 'דירת גג',
  דופלקס: 'דופלקס',
  פנטהאוז: 'פנטהאוז',
  'בית פרטי': 'בית פרטי',
};
const EN_TYPE: Record<string, string> = {
  דירה: 'apartment',
  'דירת גן': 'garden apartment',
  'דירת גג': 'penthouse-floor apartment',
  דופלקס: 'duplex',
  פנטהאוז: 'penthouse',
  'בית פרטי': 'private house',
};
const propertyNoun = (type: string | undefined, locale: Locale): string => {
  if (locale === 'en') return (type && EN_TYPE[type]) ?? 'property';
  return (type && HE_TYPE[type]) ?? 'נכס';
};

// Condition wording — mapped ONLY for the canonical values. An unrecognized
// condition string is omitted from prose entirely (we never guess "renovated").
const HE_CONDITION: Record<string, string> = {
  'חדש מקבלן': 'חדש מקבלן',
  משופץ: 'משופץ',
  שמור: 'שמור ומטופח',
  'במצב טוב': 'במצב טוב',
  'דורש שיפוץ': 'עם פוטנציאל שדרוג',
};
const EN_CONDITION: Record<string, string> = {
  'חדש מקבלן': 'brand new from the developer',
  משופץ: 'renovated',
  שמור: 'well-kept',
  'במצב טוב': 'in good condition',
  'דורש שיפוץ': 'with upgrade potential',
};

/** Area median ₪/sqm for the input's (city, neighborhood), else city, else null. */
export function areaMedianPpsqm(store: DealStore, input: ListingInput): number | null {
  if (!input.city) return null;
  const exact = store.rollups.find(
    (r) => r.city === input.city && r.neighborhood === (input.neighborhood ?? null),
  );
  if (exact?.medianPpsqm != null) return Math.round(exact.medianPpsqm);
  // fall back to the whole-city rollup (neighborhood === null) if present
  const city = store.rollups.find((r) => r.city === input.city && r.neighborhood === null);
  return city?.medianPpsqm != null ? Math.round(city.medianPpsqm) : null;
}

/**
 * Generate a grounded marketing listing from structured attributes. Pure and
 * deterministic: same input → same output. `median` is the area median ₪/sqm the
 * engine looked up (or null); it is only ever presented as clearly-attributed
 * context, never blended into the property's own claims.
 */
export function generateListing(
  input: ListingInput,
  locale: Locale,
  median: number | null,
): ListingResult {
  const he = locale !== 'en';
  const noun = propertyNoun(input.property_type, locale);
  const where = [input.neighborhood, input.city].filter(Boolean).join(he ? ', ' : ', ');

  // ---- Headline -------------------------------------------------------------
  const rooms = input.rooms;
  const cond = input.condition;
  const condWord = cond ? (he ? HE_CONDITION[cond] : EN_CONDITION[cond]) : undefined;
  const headline = he
    ? [
        rooms != null ? `${noun} ${rooms} חדרים` : `${noun}`,
        condWord ? condWord : null,
        where ? `למכירה ב${where}` : 'למכירה',
      ]
        .filter(Boolean)
        .join(' ')
    : [
        rooms != null ? `${rooms}-room ${noun}` : `${noun}`,
        condWord ? condWord : null,
        where ? `for sale in ${where}` : 'for sale',
      ]
        .filter(Boolean)
        .join(' ');

  // ---- Body sentences (2–4, each grounded) ----------------------------------
  const body: string[] = [];

  // 1) Opening: type + rooms + size + location.
  {
    const parts: string[] = [];
    if (rooms != null) parts.push(he ? `${rooms} חדרים` : `${rooms} rooms`);
    if (input.size_sqm != null) parts.push(he ? `${input.size_sqm} מ"ר` : `${input.size_sqm} sqm`);
    const spec = parts.join(he ? ', ' : ', ');
    if (he) {
      body.push(
        `${noun}${spec ? ` בת ${spec}` : ''}${where ? `, ${where}` : ''}${condWord ? `, ${condWord}` : ''}.`,
      );
    } else {
      body.push(
        `${cap(noun)}${spec ? ` of ${spec}` : ''}${where ? `, ${where}` : ''}${condWord ? `, ${condWord}` : ''}.`,
      );
    }
  }

  // 2) Floor + elevator.
  if (input.floor != null) {
    const floorTxt = he
      ? input.total_floors != null
        ? `ממוקמת בקומה ${input.floor} מתוך ${input.total_floors}`
        : `ממוקמת בקומה ${input.floor}`
      : input.total_floors != null
        ? `Located on floor ${input.floor} of ${input.total_floors}`
        : `Located on floor ${input.floor}`;
    const withElevator =
      input.has_elevator === true ? (he ? ', עם מעלית' : ', with an elevator') : '';
    body.push(`${floorTxt}${withElevator}.`);
  } else if (input.has_elevator === true) {
    body.push(he ? 'בבניין יש מעלית.' : 'The building has an elevator.');
  }

  // 3) Year built.
  if (input.year_built != null) {
    body.push(
      he
        ? `הבניין נבנה בשנת ${input.year_built}.`
        : `The building was built in ${input.year_built}.`,
    );
  }

  // 4) True amenities, woven into a closing sentence (only the ones set true).
  const trueAmenities = amenityLabels(input, locale);
  if (trueAmenities.length > 0) {
    const list = joinList(trueAmenities, locale);
    body.push(he ? `הנכס כולל ${list}.` : `The property includes ${list}.`);
  }

  // ---- Feature bullets: ONLY amenities that are true ------------------------
  const features = trueAmenities;

  // ---- Asking price ---------------------------------------------------------
  const priceLine =
    input.askingPrice != null
      ? he
        ? `מחיר מבוקש: ${nis(input.askingPrice, locale)}`
        : `Asking price: ${nis(input.askingPrice, locale)}`
      : null;

  // ---- Neutral, attributed area context -------------------------------------
  const areaContext =
    median != null
      ? he
        ? `לשם השוואה: חציון המחיר באזור עומד על כ-${ppsqm(median, locale)} (נתוני רשות המסים).`
        : `For context: the area median is about ${ppsqm(median, locale)} (Israel Tax Authority data).`
      : null;

  // ---- Assemble the plain-text copy payload ---------------------------------
  const featureBlock =
    features.length > 0
      ? `\n\n${he ? 'מאפיינים:' : 'Features:'}\n${features.map((f) => `• ${f}`).join('\n')}`
      : '';
  const text = [
    headline,
    '',
    body.join(' '),
    featureBlock ? featureBlock.trimStart() : '',
    priceLine ?? '',
    areaContext ?? '',
  ]
    .filter((s, i) => s !== '' || i === 1)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { headline, body, features, priceLine, areaContext, text };
}

/** The labels for amenities that are explicitly true (never false/unknown). */
function amenityLabels(input: ListingInput, locale: Locale): string[] {
  const he = locale !== 'en';
  const out: string[] = [];
  if (input.has_safe_room === true) out.push(he ? 'ממ"ד' : 'a safe room (mamad)');
  if (input.has_elevator === true) out.push(he ? 'מעלית' : 'an elevator');
  if (input.has_parking === true) out.push(he ? 'חניה' : 'parking');
  if (input.has_balcony === true) out.push(he ? 'מרפסת' : 'a balcony');
  return out;
}

function joinList(items: string[], locale: Locale): string {
  if (items.length <= 1) return items.join('');
  const last = locale === 'en' ? ' and ' : ' ו';
  return `${items.slice(0, -1).join(', ')}${last}${items[items.length - 1]}`;
}

function cap(s: string): string {
  return s.length > 0 ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}
