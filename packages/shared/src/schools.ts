import { z } from 'zod';

/**
 * Education stages a buyer cares about, by Israeli grade band:
 *   daycare    — גני ילדים / under-6 (grade 0)
 *   elementary — יסודי, grades 1–6
 *   middle     — חטיבת ביניים, grades 7–9
 *   high       — תיכון / על-יסודי, grades 10–12
 * A school spanning several bands (e.g. grades 1–8, 1–12) belongs to each band
 * it covers.
 */
export const SCHOOL_STAGES = ['daycare', 'elementary', 'middle', 'high'] as const;
export type SchoolStage = (typeof SCHOOL_STAGES)[number];

export const SchoolSchema = z.object({
  semel: z.string(), // סמל מוסד — the institution symbol
  name: z.string(),
  settlement: z.string(),
  stages: z.array(z.enum(SCHOOL_STAGES)),
  lat: z.number(),
  lon: z.number(),
  accuracy: z.string().nullable(), // RAMAT_DIYUK_MIKUM — location precision
});
export type School = z.infer<typeof SchoolSchema>;

export const NearbySchoolSchema = z.object({
  school: SchoolSchema,
  distanceKm: z.number(),
});
export type NearbySchool = z.infer<typeof NearbySchoolSchema>;

/** Nearest institution per stage for a point (null when none found). */
export const NearestSchoolsSchema = z.object({
  origin: z.object({ lat: z.number(), lon: z.number() }),
  daycare: NearbySchoolSchema.nullable(),
  elementary: NearbySchoolSchema.nullable(),
  middle: NearbySchoolSchema.nullable(),
  high: NearbySchoolSchema.nullable(),
});
export type NearestSchools = z.infer<typeof NearestSchoolsSchema>;

/** Grade span (from, to) -> the stages it covers. Grade 0 / span 0–0 = daycare. */
export function classifyStages(fromGrade: number, toGrade: number): SchoolStage[] {
  if (toGrade <= 0) return ['daycare'];
  const overlaps = (lo: number, hi: number) => fromGrade <= hi && toGrade >= lo;
  const stages: SchoolStage[] = [];
  if (overlaps(1, 6)) stages.push('elementary');
  if (overlaps(7, 9)) stages.push('middle');
  if (overlaps(10, 12)) stages.push('high');
  return stages;
}

const R_EARTH_KM = 6371;
/** Great-circle distance in km between two WGS84 lon/lat points. */
export function haversineKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R_EARTH_KM * Math.asin(Math.min(1, Math.sqrt(s)));
}

/**
 * Nearest school per stage to (lat, lon). Linear scan — the dataset is ~28k
 * points, trivial per lookup; callers should pre-filter by a bounding box if
 * this ever runs in a hot loop.
 */
export function nearestByStage(lat: number, lon: number, schools: School[]): NearestSchools {
  const best: Record<SchoolStage, NearbySchool | null> = {
    daycare: null,
    elementary: null,
    middle: null,
    high: null,
  };
  for (const s of schools) {
    const d = haversineKm(lat, lon, s.lat, s.lon);
    for (const stage of s.stages) {
      const cur = best[stage];
      if (cur === null || d < cur.distanceKm) {
        best[stage] = { school: s, distanceKm: Math.round(d * 100) / 100 };
      }
    }
  }
  return { origin: { lat, lon }, ...best };
}
