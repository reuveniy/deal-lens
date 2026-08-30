/** Shared normalization vocabulary and numeric helpers (ported from the pipeline). */

export const CITY_MAP: Record<string, string> = {
  'תל אביב - יפו': 'תל אביב-יפו',
  'תל אביב': 'תל אביב-יפו',
  'תל אביב יפו': 'תל אביב-יפו',
  'ת"א': 'תל אביב-יפו',
  'באר-שבע': 'באר שבע',
  'ב"ש': 'באר שבע',
  'בית-שמש': 'בית שמש',
  'מודיעין מכבים רעות': 'מודיעין-מכבים-רעות',
  מודיעין: 'מודיעין-מכבים-רעות',
};

// English aliases appear in the messy sample; matched case-insensitively.
const CITY_MAP_EN: Record<string, string> = {
  'tel aviv-yafo': 'תל אביב-יפו',
  'tel aviv': 'תל אביב-יפו',
  jerusalem: 'ירושלים',
};

export const normalizeCity = (name: string | null): string | null => {
  if (name === null) return null;
  const s = name.trim();
  if (s === '') return null;
  return CITY_MAP[s] ?? CITY_MAP_EN[s.toLowerCase()] ?? s;
};

/** round half to even (numpy/pandas .round(0)). */
export const roundHalfEven = (x: number): number => {
  const f = Math.floor(x);
  const diff = x - f;
  if (diff < 0.5) return f;
  if (diff > 0.5) return f + 1;
  return f % 2 === 0 ? f : f + 1;
};

/** pd.to_numeric(errors="coerce"). */
export const toNum = (v: unknown): number | null => {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return Number.isNaN(v) ? null : v;
  const s = String(v).trim();
  if (s === '') return null;
  const n = Number(s);
  return Number.isNaN(n) ? null : n;
};

/** numeric with the 0 sentinel masked to null. */
export const naIfZero = (v: unknown): number | null => {
  const n = toNum(v);
  return n === null || n === 0 ? null : n;
};

/** Empty/placeholder strings -> null. */
export const cleanStr = (v: unknown, dropZero = false): string | null => {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  if (s === '' || s === 'nan' || s === 'None') return null;
  if (dropZero && s === '0') return null;
  return s;
};
