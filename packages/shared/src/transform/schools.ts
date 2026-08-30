import { type School, classifyStages } from '../schools.ts';

type Raw = Record<string, unknown>;

const str = (v: unknown): string => (v == null ? '' : String(v).trim());
const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/**
 * Join the Ministry of Education "mosdot" (characteristics: name, settlement,
 * grade span) and "coordinates" (lon/lat) raw records on the institution symbol
 * (סמל מוסד = SEMEL_MOSAD) into typed School rows. Runs in memory at load time
 * (spec §7 — no cleaned artifacts persisted). A school with no coordinates, or
 * no stage we care about, is dropped.
 */
export function buildSchools(mosdotRaw: Raw[], coordsRaw: Raw[]): School[] {
  const coords = new Map<string, Raw>();
  for (const c of coordsRaw) {
    const semel = str(c.SEMEL_MOSAD);
    if (semel) coords.set(semel, c);
  }

  const schools: School[] = [];
  for (const m of mosdotRaw) {
    const semel = str(m['סמל מוסד']);
    const c = coords.get(semel);
    if (!c) continue;
    const lon = Number(c.UTM_X);
    const lat = Number(c.UTM_Y);
    // Israel's lon/lat box — guards against 0/0 and swapped or missing coords.
    if (!(lon > 34 && lon < 36 && lat > 29 && lat < 34)) continue;

    const stages = classifyStages(num(m['משכבה']), num(m['עד שכבה']));
    if (stages.length === 0) continue;

    schools.push({
      semel,
      name: str(m['שם מוסד']) || str(c.SHEM_MOSAD),
      settlement: str(m['שם ישוב']),
      stages,
      lat,
      lon,
      accuracy: str(c.RAMAT_DIYUK_MIKUM) || null,
    });
  }
  return schools;
}
