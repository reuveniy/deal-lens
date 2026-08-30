import type {
  AskResponse,
  BrokerCompsResult,
  Deal,
  EquityRadarResult,
  FairDealResult,
  FlipScreenerResult,
  ListingResult,
  MortgageResult,
  Nearby,
  OnePager,
  Overview,
  PricingResult,
  Pulse,
  QueryResult,
  RefinanceRadarResult,
  RenovationResult,
  RetrospectiveResult,
  WorkbenchResult,
} from '@deallens/shared';

export const sampleDeals: Deal[] = [
  {
    deal_id: 'N5000-0001',
    city: 'תל אביב-יפו',
    settlement_code: 5000,
    neighborhood: 'המשתלה',
    street: 'מרדכי זעירא',
    property_type: 'דירה',
    rooms: 3,
    size_sqm: 72,
    floor: 2,
    total_floors: 4,
    year_built: 2004,
    condition: null,
    has_elevator: true,
    has_parking: false,
    has_balcony: null,
    has_safe_room: true,
    deal_date: '2026-07-06',
    price_nis: 3450000,
    price_per_sqm: 47917,
    source: 'רשות המסים',
    price_per_sqm_calc: 47917,
  },
  {
    deal_id: 'N5000-0005',
    city: 'תל אביב-יפו',
    settlement_code: 5000,
    neighborhood: 'נופי ים',
    street: 'שדרות נורדאו',
    property_type: 'דירה',
    rooms: 4,
    size_sqm: 105,
    floor: 5,
    total_floors: 8,
    year_built: 2015,
    condition: 'משופץ',
    has_elevator: true,
    has_parking: true,
    has_balcony: true,
    has_safe_room: true,
    deal_date: '2026-06-06',
    price_nis: 4610000,
    price_per_sqm: 43905,
    source: 'רשות המסים',
    price_per_sqm_calc: 43905,
  },
];

export const askLlm: AskResponse = {
  result: {
    spec: { city: 'תל אביב-יפו', rooms_min: 3, rooms_max: 3 },
    aggregates: {
      count: 162,
      medianPrice: 3744500,
      medianPpsqm: 47900,
      minPrice: 180000,
      maxPrice: 9625000,
    },
    deals: sampleDeals,
    totalMatches: 164,
    enoughData: true,
  },
  narration:
    'דירת 3 חדרים בתל אביב-יפו עולה בחציון 3.74 מיליון ₪ בשנה האחרונה, על סמך 162 עסקאות. הטווח נע בין 180,000 ₪ ל-9,625,000 ₪.',
  mode: 'llm',
  citedDealIds: ['N5000-0001', 'N5000-0005'],
};

export const askFallback: AskResponse = {
  ...askLlm,
  narration: null,
  mode: 'fallback',
};

export const askNotEnough: AskResponse = {
  result: {
    spec: { city: 'אורנית', rooms_min: 6 },
    aggregates: {
      count: 3,
      medianPrice: 4200000,
      medianPpsqm: 21000,
      minPrice: 3800000,
      maxPrice: 4900000,
    },
    deals: sampleDeals.slice(0, 1),
    totalMatches: 3,
    enoughData: false,
  },
  narration: null,
  mode: 'llm',
  citedDealIds: [],
};

export const nearby: Nearby = {
  city: 'תל אביב-יפו',
  detectedCity: 'Tel Aviv',
  detectedCountry: 'Israel',
  result: askLlm.result,
};

export const onePager: OnePager = {
  city: 'תל אביב-יפו',
  totalDeals: 1490,
  medianPrice: 3744500,
  medianPpsqm: 47900,
  byRooms: [
    { rooms: 2, deals: 215, medianPrice: 2850000 },
    { rooms: 3, deals: 162, medianPrice: 3744500 },
    { rooms: 4, deals: 161, medianPrice: 4610000 },
    { rooms: 5, deals: 90, medianPrice: 6200000 },
  ],
  neighborhoods: [
    {
      city: 'תל אביב-יפו',
      neighborhood: 'המשתלה',
      deals: 41,
      medianPrice: 3620000,
      medianPpsqm: 47900,
    },
    {
      city: 'תל אביב-יפו',
      neighborhood: 'נופי ים',
      deals: 33,
      medianPrice: 5100000,
      medianPpsqm: 56000,
    },
    {
      city: 'תל אביב-יפו',
      neighborhood: 'הצפון הישן',
      deals: 28,
      medianPrice: 4800000,
      medianPpsqm: 52000,
    },
  ],
};

export const adminOverview: Overview = {
  store: {
    dealsLoaded: 8717,
    cities: ['תל אביב-יפו', 'חולון', 'אורנית'],
    swappedAt: '2026-08-30T03:12:00Z',
  },
  madlanQuality: [
    {
      id: 'duplicate_deal_id',
      label: 'שורות עם deal_id כפול',
      count: 10,
      classification: 'error',
      reasoning:
        'אותו deal_id מופיע ביותר משורה אחת — שגיאת נתונים. שכבת הניקוי בזיכרון מסירה את הכפילויות בטעינה, כך שהחנות שומרת רשומה אחת בלבד לכל מזהה.',
    },
    {
      id: 'unparseable_prices',
      label: 'מחירים שלא ניתן לפענח',
      count: 4,
      classification: 'plausible_edge_case',
      reasoning:
        'חלק מהמחירים אינם ניתנים לפענוח. חלק מההעברות (מתנות, ירושות, פיצולים) מדווחות ללא מחיר — ערך חסר לגיטימי; הטעינה מותירה אותם כ-null ולא כולל אותם בחציונים.',
    },
    {
      id: 'empty_city',
      label: 'שורות ללא עיר',
      count: 2,
      classification: 'needs_human',
      reasoning:
        'חלק מהשורות חסרות עיר. ייתכן שזה לגיטימי (רשומה חלקית מהמקור) וייתכן שזו שגיאת המרה — שווה בדיקה אנושית לפני שמייחסים לעיר כלשהי.',
    },
  ],
  recompute: {
    state: 'ok',
    phase: null,
    startedAt: null,
    finishedAt: '2026-08-30T03:12:00Z',
    error: null,
    trigger: 'deals',
  },
  sources: [
    {
      id: 'deals',
      label: 'עסקאות (nadlan.gov.il)',
      rows: 4638,
      files: 9,
      fetchedAt: '2026-08-30T00:22:00Z',
      updatable: true,
    },
    {
      id: 'madlan',
      label: 'דגימת מדלן (קובץ האתגר)',
      rows: 530,
      files: 1,
      fetchedAt: '2026-08-27T00:00:00Z',
      updatable: false,
    },
    {
      id: 'settlements',
      label: 'יישובים (data.gov.il)',
      rows: 1310,
      files: 1,
      fetchedAt: '2026-08-29T22:49:00Z',
      updatable: true,
    },
  ],
  requestsToday: 9412,
  llm: {
    provider: 'anthropic',
    keyLast4: '8f2k',
    validatedAt: '2026-08-30T09:14:00Z',
    costTodayUsd: 11.2,
  },
  scraperFlags: 2,
};

export const pulse: Pulse = {
  deals: 8717,
  cities: 63,
  lastRefresh: '2026-08-30T03:12:00Z',
};

/**
 * A mocked route value. Either a single fixture used for both languages, a
 * `{ he, en }` pair chosen by the request's `?locale=` query param, or a
 * function that derives the response from the request (URL + init) — the latter
 * is how a POST route can answer per-pane by inspecting its request body (the
 * dual-pane panes each render in their own i18n instance, but the app's data
 * client keys the URL off a single shared instance, so `?locale=` alone cannot
 * tell the panes apart — see `stories/localeData.tsx` for the query-cache seeding
 * used by GET-driven stories).
 */
export type MockRoute =
  | unknown
  | { he: unknown; en: unknown }
  | ((url: string, init?: RequestInit) => unknown);

function isLocalePair(v: unknown): v is { he: unknown; en: unknown } {
  return (
    typeof v === 'object' &&
    v !== null &&
    !Array.isArray(v) &&
    Object.keys(v).length === 2 &&
    'he' in v &&
    'en' in v
  );
}

/** Stub window.fetch for page stories, routing by URL to a fixture. */
export function mockFetch(routes: Record<string, MockRoute>): () => void {
  const original = window.fetch;
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString();
    const locale: 'he' | 'en' = /[?&]locale=en(&|$)/.test(url) ? 'en' : 'he';
    const match = Object.keys(routes).find((r) => url.includes(r));
    let body: unknown = { error: 'not_mocked' };
    if (match !== undefined) {
      const route = routes[match];
      if (typeof route === 'function') {
        body = (route as (u: string, i?: RequestInit) => unknown)(url, init);
      } else if (isLocalePair(route)) {
        body = route[locale];
      } else {
        body = route;
      }
    }
    return Promise.resolve(
      new Response(JSON.stringify(body), { status: match !== undefined ? 200 : 404 }),
    );
  };
  return () => {
    window.fetch = original;
  };
}

export const dealSchools = {
  located: true,
  city: 'תל אביב-יפו',
  street: 'דיזנגוף',
  nearest: {
    origin: { lat: 32.0744, lon: 34.7779 },
    daycare: {
      school: {
        semel: '1',
        name: 'גן דולפין',
        settlement: 'תל אביב-יפו',
        stages: ['daycare'],
        lat: 32.076,
        lon: 34.778,
        accuracy: 'גבוהה',
      },
      distanceKm: 0.29,
    },
    elementary: {
      school: {
        semel: '2',
        name: 'גבריאלי-הכרמל',
        settlement: 'תל אביב-יפו',
        stages: ['elementary'],
        lat: 32.075,
        lon: 34.777,
        accuracy: 'גבוהה',
      },
      distanceKm: 0.11,
    },
    middle: {
      school: {
        semel: '3',
        name: 'תיכון עירוני א',
        settlement: 'תל אביב-יפו',
        stages: ['middle', 'high'],
        lat: 32.079,
        lon: 34.78,
        accuracy: 'בינונית',
      },
      distanceKm: 0.55,
    },
    high: {
      school: {
        semel: '3',
        name: 'תיכון עירוני א',
        settlement: 'תל אביב-יפו',
        stages: ['middle', 'high'],
        lat: 32.079,
        lon: 34.78,
        accuracy: 'בינונית',
      },
      distanceKm: 0.55,
    },
  },
};
export const dealSchoolsNotLocated = {
  located: false,
  city: 'אורנית',
  street: 'הזית',
  nearest: null,
};

export const meLoggedOut = {
  email: null,
  isAdmin: false,
  googleEnabled: true,
  devLoginEnabled: false,
};
export const meLoggedIn = {
  email: 'buyer@gmail.com',
  isAdmin: false,
  googleEnabled: true,
  devLoginEnabled: false,
};

export const mortgage: MortgageResult = {
  maxMonthlyPayment: 8000,
  maxLoanByIncome: 1368000,
  ltvCeiling: 0.75,
  budgetByIncome: 1851000,
  budgetByEquity: 1932000,
  budget: 1851000,
  binding: 'income',
  purchaseCosts: 16900,
  matchingDeals: 58,
  sampleDeals,
};

export const fairDeal: FairDealResult = {
  verdict: 'above',
  askingPpsqm: 50000,
  compMedianPpsqm: 47900,
  deltaPct: 4.4,
  comps: 34,
  compSample: sampleDeals,
};

export const pricing: PricingResult = {
  estimate: 3480000,
  low: 3050000,
  high: 3990000,
  pointPpsqm: 48300,
  compMedianPpsqm: 47900,
  bandWidthPct: 0.27,
  confidence: 'moderate',
  comps: 34,
  compScope: 'neighborhood',
  enoughData: true,
  compSample: sampleDeals,
  memo: 'ההערכה לדירתכם היא כ-3.48 מיליון ₪ (טווח 3,050,000–3,990,000 ₪), על בסיס חציון של 47,900 ₪/מ"ר בשכונה.\n• עסקה N5000-0001 (72 מ"ר) נסגרה ב-3,450,000 ₪ — קרובה מאוד לנכס שלכם.\n• עסקה N5000-0005 (105 מ"ר, משופצת) נסגרה ב-4,610,000 ₪.\n• הטווח בינוני — נתוני השכונה עקביים אך לא צפופים, כדאי לתמחר סביב המרכז.',
  mode: 'llm',
};

export const pricingNotEnough: PricingResult = {
  estimate: null,
  low: null,
  high: null,
  pointPpsqm: null,
  compMedianPpsqm: null,
  bandWidthPct: null,
  confidence: 'wide',
  comps: 3,
  compScope: 'none',
  enoughData: false,
  compSample: sampleDeals.slice(0, 1),
  memo: null,
  mode: 'insufficient',
};

export const retrospective: RetrospectiveResult = {
  city: 'תל אביב-יפו',
  years: [
    { year: 2021, deals: 420, medianPrice: 3120000, medianPpsqm: 39800, enoughData: true },
    { year: 2022, deals: 512, medianPrice: 3380000, medianPpsqm: 43100, enoughData: true },
    { year: 2023, deals: 468, medianPrice: 3510000, medianPpsqm: 45600, enoughData: true },
    { year: 2024, deals: 501, medianPrice: 3690000, medianPpsqm: 47200, enoughData: true },
    { year: 2025, deals: 389, medianPrice: 3744500, medianPpsqm: 47900, enoughData: true },
  ],
  totalDeals: 2290,
  countedYears: 5,
  firstYear: 2021,
  lastYear: 2025,
  firstPpsqm: 39800,
  lastPpsqm: 47900,
  changePct: 20.4,
  direction: 'rising',
  peakYear: 2025,
  enoughData: true,
  narrative:
    'בתל אביב-יפו, בין 2021 ל-2025, חציון ה-₪/מ"ר עלה מ-39,800 ₪/מ"ר ל-47,900 ₪/מ"ר — שינוי של +20.4%.\n• נפח: 389 עסקאות ב-2025, 2,290 בסך הכול על פני 5 שנים שנמדדו.\n• מגמה עולה — רוח גבית למוכר; תמחור סביב החציון העדכני סביר, עם מקום למשא-ומתן כלפי מעלה.\n• ההשוואה בין שנים לפי חציונים; שנים דלות (מתחת ל-5 עסקאות) לא נכללו בקו המגמה.',
  mode: 'ok',
};

export const retrospectiveThin: RetrospectiveResult = {
  city: 'אורנית',
  years: [
    { year: 2023, deals: 3, medianPrice: 2450000, medianPpsqm: 21000, enoughData: false },
    { year: 2025, deals: 4, medianPrice: 2600000, medianPpsqm: 22400, enoughData: false },
  ],
  totalDeals: 7,
  countedYears: 0,
  firstYear: null,
  lastYear: null,
  firstPpsqm: null,
  lastPpsqm: null,
  changePct: null,
  direction: null,
  peakYear: null,
  enoughData: false,
  narrative: null,
  mode: 'insufficient',
};

export const renovation: RenovationResult = {
  city: 'תל אביב-יפו',
  rooms: null,
  renovatedCount: 62,
  unrenovatedCount: 88,
  renovatedMedianPpsqm: 54200,
  unrenovatedMedianPpsqm: 44100,
  upliftPpsqm: 10100,
  upliftPct: 22.9,
  medianSize: 82,
  exampleUplift: 828200,
  sampleRenovated: sampleDeals,
  sampleUnrenovated: sampleDeals.slice(0, 1),
  enoughData: true,
  narrative:
    'בתל אביב-יפו, דירה משופצת או חדשה מקבלן נסחרת בחציון 54,200 ₪/מ"ר לעומת 44,100 ₪/מ"ר ללא שיפוץ — פער של 10,100 ₪/מ"ר (+22.9%).\n• על דירה טיפוסית בגודל 82 מ"ר, הפער מסתכם בכ-828,200 ₪ בשווי.\n• מבוסס על 62 עסקאות משופצות מול 88 לא-משופצות.\n• הפרמיה משמעותית — שיפוץ עשוי להשתלם, בכפוף לעלות בפועל.\n• הפער משקף מצב הנכס לצד גורמים נוספים (גיל בניין, מיקום); אינו הבטחת תשואה על שיפוץ.',
  mode: 'ok',
};

export const renovationThin: RenovationResult = {
  city: 'אורנית',
  rooms: 5,
  renovatedCount: 2,
  unrenovatedCount: 3,
  renovatedMedianPpsqm: null,
  unrenovatedMedianPpsqm: null,
  upliftPpsqm: null,
  upliftPct: null,
  medianSize: null,
  exampleUplift: null,
  sampleRenovated: sampleDeals.slice(0, 1),
  sampleUnrenovated: sampleDeals.slice(0, 1),
  enoughData: false,
  narrative: null,
  mode: 'insufficient',
};

export const cities = {
  cities: [
    { value: 'תל אביב-יפו', label: 'Tel Aviv-Yafo' },
    { value: 'חולון', label: 'Holon' },
  ],
};
// The server localizes /api/cities labels by `?locale=`; `cities` carries the
// English labels (LTR pane), `citiesHe` the Hebrew labels (RTL pane).
export const citiesHe = {
  cities: [
    { value: 'תל אביב-יפו', label: 'תל אביב-יפו' },
    { value: 'חולון', label: 'חולון' },
  ],
};
export const safeRoom = {
  city: 'תל אביב-יפו',
  withCount: 41,
  withoutCount: 33,
  medianPpsqmWith: 54200,
  medianPpsqmWithout: 47900,
  premiumPct: 13.2,
  enoughData: true,
};

export const negotiation = {
  fairDeal,
  brief:
    'המחיר המבוקש גבוה ב-4.4% מהחציון של השוואות (47,900 ₪/מ"ר).\n• עסקה N5000-0005 נסגרה ב-4,610,000 ₪.\n• הציעו קרוב לחציון והציגו את ההשוואות.',
  mode: 'llm' as const,
};

// --- English fixture mirrors -------------------------------------------------
// Deal records are Hebrew at the source; the real server localizes place names
// and enums by `?locale=` (spec §8). Storybook has no server, so these maps let
// each story hand the English/LTR pane Latin place names + English enums that
// mirror the Hebrew/RTL pane, keeping the two panes language-consistent.
const CITY_EN: Record<string, string> = {
  'תל אביב-יפו': 'Tel Aviv-Yafo',
  חולון: 'Holon',
  אורנית: 'Oranit',
};
const NBHD_EN: Record<string, string> = {
  המשתלה: 'Hamishtala',
  'נופי ים': 'Nofei Yam',
  'הצפון הישן': 'Old North',
  הר: 'Har',
};
const STREET_EN: Record<string, string> = {
  'מרדכי זעירא': 'Mordechai Zeira',
  'שדרות נורדאו': 'Sderot Nordau',
  הרצל: 'Herzl',
  הזית: 'Hazayit',
  דיזנגוף: 'Dizengoff',
};
const PROP_EN: Record<string, string> = {
  דירה: 'Apartment',
  'בית פרטי': 'House',
  'דירת גן': 'Garden apartment',
  פנטהאוז: 'Penthouse',
  'דו משפחתי': 'Two-family house',
};
const COND_EN: Record<string, string> = {
  משופץ: 'Renovated',
  'חדש מקבלן': 'New from developer',
  'דורש שיפוץ': 'Needs renovation',
  שמור: 'Well-kept',
};
const mapEn = (map: Record<string, string>, v: string | null): string | null =>
  v === null ? null : (map[v] ?? v);

/** Map one Hebrew deal to its English counterpart (city, neighborhood, street,
 * property type, condition, source) — the same fields the server translates. */
export function dealToEn(d: Deal): Deal {
  return {
    ...d,
    city: mapEn(CITY_EN, d.city) ?? d.city,
    neighborhood: mapEn(NBHD_EN, d.neighborhood),
    street: mapEn(STREET_EN, d.street),
    property_type: mapEn(PROP_EN, d.property_type) ?? d.property_type,
    condition: mapEn(COND_EN, d.condition),
    source: d.source === 'רשות המסים' ? 'Tax Authority' : d.source,
  };
}

export const sampleDealsEn: Deal[] = sampleDeals.map(dealToEn);

export const askResultEn: QueryResult = {
  ...askLlm.result,
  spec: { city: 'Tel Aviv-Yafo', rooms_min: 3, rooms_max: 3 },
  deals: sampleDealsEn,
};

export const askLlmEn: AskResponse = {
  ...askLlm,
  result: askResultEn,
  narration:
    'A 3-room apartment in Tel Aviv-Yafo has a median price of 3.74 million ₪ over the last year, based on 162 deals. Prices range from 180,000 ₪ to 9,625,000 ₪.',
  citedDealIds: ['N5000-0001', 'N5000-0005'],
};

export const nearbyEn: Nearby = {
  city: 'Tel Aviv-Yafo',
  detectedCity: 'Tel Aviv',
  detectedCountry: 'Israel',
  result: askResultEn,
};

export const onePagerEn: OnePager = {
  ...onePager,
  city: 'Tel Aviv-Yafo',
  neighborhoods: onePager.neighborhoods.map((n) => ({
    ...n,
    city: 'Tel Aviv-Yafo',
    neighborhood: n.neighborhood === null ? null : (NBHD_EN[n.neighborhood] ?? n.neighborhood),
  })),
};

export const tutorQuestionEn = {
  question: {
    city: 'Tel Aviv-Yafo',
    rooms: 3,
    actualMedianPpsqm: 47900,
    deals: 162,
    prompt: 'What does a square metre of a 3-room apartment in Tel Aviv-Yafo cost? (median)',
  },
};

export const dealSchoolsEn = {
  located: true,
  city: 'Tel Aviv-Yafo',
  street: 'Dizengoff',
  nearest: {
    origin: { lat: 32.0744, lon: 34.7779 },
    daycare: {
      school: {
        semel: '1',
        name: 'Dolphin Daycare',
        settlement: 'Tel Aviv-Yafo',
        stages: ['daycare'],
        lat: 32.076,
        lon: 34.778,
        accuracy: 'high',
      },
      distanceKm: 0.29,
    },
    elementary: {
      school: {
        semel: '2',
        name: 'Gavrieli-HaCarmel',
        settlement: 'Tel Aviv-Yafo',
        stages: ['elementary'],
        lat: 32.075,
        lon: 34.777,
        accuracy: 'high',
      },
      distanceKm: 0.11,
    },
    middle: {
      school: {
        semel: '3',
        name: 'Ironi Alef High',
        settlement: 'Tel Aviv-Yafo',
        stages: ['middle', 'high'],
        lat: 32.079,
        lon: 34.78,
        accuracy: 'medium',
      },
      distanceKm: 0.55,
    },
    high: {
      school: {
        semel: '3',
        name: 'Ironi Alef High',
        settlement: 'Tel Aviv-Yafo',
        stages: ['middle', 'high'],
        lat: 32.079,
        lon: 34.78,
        accuracy: 'medium',
      },
      distanceKm: 0.55,
    },
  },
};

export const comparison = {
  a: {
    label: 'תל אביב-יפו',
    deals: 1490,
    medianPrice: 3744500,
    medianPpsqm: 47900,
    medianRooms: 3,
    medianSize: 88,
    enoughData: true,
  },
  b: {
    label: 'חולון',
    deals: 320,
    medianPrice: 2100000,
    medianPpsqm: 30900,
    medianRooms: 3.5,
    medianSize: 78,
    enoughData: true,
  },
  verdict: 'חולון זולה משמעותית: **30,900 ₪/מ"ר** מול **47,900 ₪/מ"ר** בתל אביב — פער של כ-35%.',
};
export const tutorQuestion = {
  question: {
    city: 'תל אביב-יפו',
    rooms: 3,
    actualMedianPpsqm: 47900,
    deals: 162,
    prompt: 'כמה עולה מ"ר של דירת 3 חדרים בתל אביב-יפו? (חציון)',
  },
};
export const tutorGrade = {
  guess: 42000,
  actual: 47900,
  errorPct: 12.3,
  verdict: 'close' as const,
};

export const requirements = {
  spec: { city: 'חולון', rooms_min: 4, price_max: 2500000, has_safe_room: true },
  result: askNotEnough.result,
  baseMatches: 0,
  tradeoffs: [
    { field: 'has_safe_room', value: true, matchesWithout: 244, unlocked: 244 },
    { field: 'price_max', value: 2500000, matchesWithout: 12, unlocked: 12 },
    { field: 'rooms_min', value: 4, matchesWithout: 8, unlocked: 8 },
  ],
  explanation:
    'הדרישה היקרה ביותר היא הממ"ד — ויתור עליה לבדה פותח 244 עסקאות. תקציב של 2.5 מיליון ₪ הוא המגבלה הבאה. פשרה סבירה: לוותר על הממ"ד או להעלות מעט את התקציב.',
};

export const refinance: RefinanceRadarResult = {
  input: {},
  currentRate: 3.5,
  ratesAvailable: true,
  scanned: 8500,
  totalOpportunities: 42,
  opportunities: [
    {
      deal: sampleDeals[0]!,
      rateAtDeal: 8.4,
      currentRate: 3.5,
      rateDropPct: 4.9,
      estLoan: 2415000,
      remainingMonths: 96,
      monthlySaving: 2317,
      totalSaving: 222432,
    },
    {
      deal: sampleDeals[1]!,
      rateAtDeal: 4.75,
      currentRate: 3.5,
      rateDropPct: 1.25,
      estLoan: 3227000,
      remainingMonths: 270,
      monthlySaving: 0,
      totalSaving: 0,
    },
  ],
};

export const workbench: WorkbenchResult = {
  clientCount: 3,
  totalBudget: 5423000,
  clients: [
    {
      id: 'seed-1',
      label: 'משפחת כהן',
      buyerType: 'single',
      city: 'חולון',
      enoughData: true,
      mortgage: {
        maxMonthlyPayment: 8800,
        maxLoanByIncome: 1504000,
        ltvCeiling: 0.75,
        budgetByIncome: 2180000,
        budgetByEquity: 2704000,
        budget: 2180000,
        binding: 'income',
        purchaseCosts: 23600,
        matchingDeals: 42,
        sampleDeals,
      },
    },
    {
      id: 'seed-2',
      label: 'דנה — משקיעה',
      buyerType: 'investor',
      city: null,
      enoughData: true,
      mortgage: {
        maxMonthlyPayment: 12000,
        maxLoanByIncome: 2052000,
        ltvCeiling: 0.5,
        budgetByIncome: 3211000,
        budgetByEquity: 2318000,
        budget: 2318000,
        binding: 'equity',
        purchaseCosts: 40600,
        matchingDeals: 130,
        sampleDeals,
      },
    },
    {
      id: 'seed-3',
      label: 'משפחה צעירה',
      buyerType: 'single',
      city: 'אורנית',
      enoughData: false,
      mortgage: {
        maxMonthlyPayment: 4000,
        maxLoanByIncome: 684000,
        ltvCeiling: 0.75,
        budgetByIncome: 925000,
        budgetByEquity: 966000,
        budget: 925000,
        binding: 'income',
        purchaseCosts: 8450,
        matchingDeals: 3,
        sampleDeals: sampleDeals.slice(0, 1),
      },
    },
  ],
};

export const brokerComps: BrokerCompsResult = {
  spec: {
    city: 'תל אביב-יפו',
    neighborhood: 'המשתלה',
    property_type: 'דירה',
    rooms: 3,
    size_sqm: 72,
    has_safe_room: true,
    has_elevator: true,
  },
  comps: sampleDeals,
  compCount: 34,
  medianPpsqm: 47900,
  medianPrice: 3450000,
  estimatedValue: 3448800,
  memo: 'הנכס — דירת 3 חדרים, 72 מ"ר בהמשתלה — מוערך סביב 3.45 מיליון ₪ לפי חציון של 47,900 ₪/מ"ר מהשוואות.\n• עסקה N5000-0001 (72 מ"ר, המשתלה) נסגרה ב-3,450,000 ₪ — התאמה כמעט מדויקת.\n• עסקה N5000-0005 (105 מ"ר, נופי ים) נסגרה ב-4,610,000 ₪ ותומכת בטווח ₪/מ"ר.\n• עם ממ"ד ומעלית, ההערכה בקצה העליון של הטווח.',
  mode: 'llm',
  enoughData: true,
};

export const brokerCompsFallback: BrokerCompsResult = {
  ...brokerComps,
  spec: { city: 'תל אביב-יפו', rooms: 3, size_sqm: 72, has_safe_room: true },
  memo: null,
  mode: 'fallback',
};

export const brokerCompsThin: BrokerCompsResult = {
  spec: { city: 'אורנית', rooms: 6, size_sqm: 220 },
  comps: sampleDeals.slice(0, 1),
  compCount: 3,
  medianPpsqm: null,
  medianPrice: null,
  estimatedValue: null,
  memo: null,
  mode: 'llm',
  enoughData: false,
};

export const listing: ListingResult = {
  headline: 'דירה 4 חדרים משופץ למכירה בהמשתלה, תל אביב-יפו',
  body: [
    'דירה בת 4 חדרים, 95 מ"ר, המשתלה, תל אביב-יפו, משופץ.',
    'ממוקמת בקומה 3 מתוך 6, עם מעלית.',
    'הבניין נבנה בשנת 2015.',
    'הנכס כולל ממ"ד, מעלית וחניה.',
  ],
  features: ['ממ"ד', 'מעלית', 'חניה'],
  priceLine: 'מחיר מבוקש: 3,450,000 ₪',
  areaContext: 'לשם השוואה: חציון המחיר באזור עומד על כ-47,900 ₪/מ"ר (נתוני רשות המסים).',
  text: 'דירה 4 חדרים משופץ למכירה בהמשתלה, תל אביב-יפו\n\nדירה בת 4 חדרים, 95 מ"ר, המשתלה, תל אביב-יפו, משופץ. ממוקמת בקומה 3 מתוך 6, עם מעלית. הבניין נבנה בשנת 2015. הנכס כולל ממ"ד, מעלית וחניה.\n\nמאפיינים:\n• ממ"ד\n• מעלית\n• חניה\n\nמחיר מבוקש: 3,450,000 ₪\nלשם השוואה: חציון המחיר באזור עומד על כ-47,900 ₪/מ"ר (נתוני רשות המסים).',
};

export const reality = {
  budget: 2000000,
  affordable: 210,
  medianSize: 72,
  medianPpsqm: 27500,
  enoughData: true,
  byRooms: [
    { rooms: 2, deals: 90, medianSize: 58 },
    { rooms: 3, deals: 88, medianSize: 74 },
    { rooms: 4, deals: 32, medianSize: 96 },
  ],
};

const flipDeal: Deal = {
  ...(sampleDeals[0] as Deal),
  deal_id: 'N5000-0042',
  neighborhood: 'המשתלה',
  street: 'הרצל',
  size_sqm: 80,
  rooms: 3,
  price_nis: 2880000,
  price_per_sqm: 36000,
  price_per_sqm_calc: 36000,
  condition: 'דורש שיפוץ',
};

export const flipScreener: FlipScreenerResult = {
  input: { city: 'תל אביב-יפו', maxBudget: 4000000 },
  opportunities: [
    {
      deal: flipDeal,
      dealPpsqm: 36000,
      areaMedianPpsqm: 47900,
      targetPpsqm: 54200,
      renovatedMedianPpsqm: 54200,
      renovatedSample: 9,
      discountPct: 24.8,
      estResaleValue: 4336000,
      renovationCost: 280000,
      transactionCosts: 230400,
      estProfit: 945600,
      roiPct: 27.6,
      areaSample: 41,
      enoughData: true,
      comps: sampleDeals,
      thesis:
        'הנכס ברחוב הרצל (N5000-0042) תומחר ב-36,000 ₪/מ"ר — 24.8% מתחת לחציון השכונה (47,900 ₪/מ"ר).\n• שיפוץ מביא לרמת המשופצות באזור, 54,200 ₪/מ"ר (עסקה N5000-0005 נסגרה ב-4,610,000 ₪).\n• רווח גולמי מוערך כ-945,600 ₪ על השקעה כוללת, ROI ~27.6%.\n• סיכון עיקרי: היקף השיפוץ בפועל ומיסוי רכישה למשקיע.',
      thesisMode: 'llm',
    },
    {
      deal: {
        ...(sampleDeals[1] as Deal),
        deal_id: 'N5000-0071',
        price_nis: 3900000,
        price_per_sqm_calc: 37142,
        price_per_sqm: 37142,
      },
      dealPpsqm: 37142,
      areaMedianPpsqm: 44000,
      targetPpsqm: 44000,
      renovatedMedianPpsqm: null,
      renovatedSample: 1,
      discountPct: 15.6,
      estResaleValue: 4620000,
      renovationCost: 367500,
      transactionCosts: 312000,
      estProfit: 40500,
      roiPct: 0.9,
      areaSample: 3,
      enoughData: false,
      comps: sampleDeals.slice(0, 1),
      thesis: null,
      thesisMode: 'insufficient',
    },
  ],
  candidatesScanned: 214,
  areasCovered: 37,
  totalOpportunities: 46,
};

const equityAsset: Deal = {
  ...(sampleDeals[0] as Deal),
  deal_id: 'N5000-0100',
  neighborhood: 'המשתלה',
  street: 'הרצל',
  size_sqm: 95,
  rooms: 4,
  price_nis: 4_200_000,
  deal_date: '2024-05-10',
  price_per_sqm: 44210,
  price_per_sqm_calc: 44210,
};
const equityOriginal: Deal = {
  ...equityAsset,
  deal_id: 'N5000-0100-P1',
  deal_date: '2006-03-22',
  price_nis: 980_000,
  price_per_sqm: 10315,
  price_per_sqm_calc: 10315,
};

export const equityRadar: EquityRadarResult = {
  input: { city: 'תל אביב-יפו', minYearsHeld: 8 },
  leads: [
    {
      asset: equityAsset,
      originalDeal: equityOriginal,
      originalPrice: 980_000,
      originalYear: 2006,
      yearsHeld: 20.4,
      salesCount: 2,
      areaMedianPpsqm: 47900,
      estCurrentValue: 4_550_500,
      equityGain: 3_570_500,
      gainPct: 364.3,
      areaSample: 41,
      enoughData: true,
      thesis:
        'תל אביב-יפו, המשתלה · 4 חד׳, 95 מ"ר — מוחזק זמן רב מאוד: נרכש ב-2006 תמורת 980,000 ₪ (עסקה N5000-0100-P1), לפני כ-20.4 שנים.\n• שווי נוכחי מוערך 4,550,500 ₪ — 95 מ"ר × חציון האזור 47,900 ₪/מ"ר (41 עסקאות באזור).\n• אקוויטי עצום: כ-3,570,500 ₪ מעל מחיר הרכישה (364.3%) — יעד לפנייה יזומה לרכישה.\n• סיכון עיקרי: השווי הנוכחי הוא הערכה מחציון האזור, לא שומה.',
      thesisMode: 'template',
    },
    {
      asset: {
        ...equityAsset,
        deal_id: 'N3760-0044',
        city: 'אורנית',
        neighborhood: 'הר',
        street: 'הזית',
        size_sqm: 160,
        rooms: 6,
      },
      originalDeal: {
        ...equityOriginal,
        deal_id: 'N3760-0044-P1',
        city: 'אורנית',
        neighborhood: 'הר',
        street: 'הזית',
        size_sqm: 160,
        rooms: 6,
        deal_date: '2011-09-01',
        price_nis: 1_650_000,
      },
      originalPrice: 1_650_000,
      originalYear: 2011,
      yearsHeld: 14.9,
      salesCount: 2,
      areaMedianPpsqm: 21000,
      estCurrentValue: 3_360_000,
      equityGain: 1_710_000,
      gainPct: 103.6,
      areaSample: 3,
      enoughData: false,
      thesis: null,
      thesisMode: 'insufficient',
    },
  ],
  assetsWithHistory: 128,
  scanned: 96,
  areasCovered: 34,
  totalLeads: 22,
};

// --- English mirrors that depend on the fixtures above ----------------------

export const flipScreenerEn: FlipScreenerResult = {
  ...flipScreener,
  input: { city: 'Tel Aviv-Yafo', maxBudget: 4000000 },
  opportunities: flipScreener.opportunities.map((o) => ({
    ...o,
    deal: dealToEn(o.deal),
    comps: o.comps.map(dealToEn),
    thesis:
      o.thesis === null
        ? null
        : "The property on Herzl (N5000-0042) is priced at 36,000 ₪/sqm — 24.8% below the neighborhood median (47,900 ₪/sqm).\n• A renovation lifts it to the area's renovated level, 54,200 ₪/sqm (deal N5000-0005 closed at 4,610,000 ₪).\n• Estimated gross profit ~945,600 ₪ on total outlay, ROI ~27.6%.\n• Main risk: actual renovation scope and investor purchase tax.",
  })),
};

export const equityRadarEn: EquityRadarResult = {
  ...equityRadar,
  input: { city: 'Tel Aviv-Yafo', minYearsHeld: 8 },
  leads: equityRadar.leads.map((l) => ({
    ...l,
    asset: dealToEn(l.asset),
    originalDeal: l.originalDeal ? dealToEn(l.originalDeal) : l.originalDeal,
    thesis:
      l.thesis === null
        ? null
        : 'Tel Aviv-Yafo, Hamishtala · 4 rooms, 95 sqm — held a very long time: bought in 2006 for 980,000 ₪ (deal N5000-0100-P1), about 20.4 years ago.\n• Estimated current value 4,550,500 ₪ — 95 sqm × area median 47,900 ₪/sqm (41 area deals).\n• Large equity: ~3,570,500 ₪ above purchase price (364.3%) — a target for a proactive acquisition approach.\n• Main risk: current value is an estimate from the area median, not an appraisal.',
  })),
};

export const workbenchEn: WorkbenchResult = {
  ...workbench,
  clients: workbench.clients.map((c, i) => ({
    ...c,
    label: ['The Cohen family', 'Dana — investor', 'Young family'][i] ?? c.label,
    city: c.city === null ? null : (CITY_EN[c.city] ?? c.city),
    mortgage: { ...c.mortgage, sampleDeals: c.mortgage.sampleDeals.map(dealToEn) },
  })),
};
