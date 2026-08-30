import type { FastifyRequest } from 'fastify';
import type { DealStore } from './store.ts';

/**
 * Approximate the client's city from their IP, to seed the buyer view with
 * nearby deals. Uses a free no-key geo endpoint; on any failure (private IP,
 * offline, rate limit) it returns null and the UI shows the whole market —
 * never blocks. The result is a city string that must exist in the store.
 */
interface GeoResult {
  city: string;
  detectedCity: string | null;
  detectedCountry: string | null;
}

// External city names -> our canonical Hebrew store cities.
const CITY_ALIASES: Record<string, string> = {
  'tel aviv': 'תל אביב-יפו',
  'tel aviv-yafo': 'תל אביב-יפו',
  jerusalem: 'ירושלים',
  haifa: 'חיפה',
  'rishon leziyyon': 'ראשון לציון',
  'rishon lezion': 'ראשון לציון',
  netanya: 'נתניה',
  'petah tikva': 'פתח תקווה',
  'be er sheva': 'באר שבע',
  beersheba: 'באר שבע',
  holon: 'חולון',
  'bat yam': 'בת ים',
  'ramat gan': 'רמת גן',
  herzliya: 'הרצליה',
  'kfar saba': 'כפר סבא',
  raanana: 'רעננה',
  ashdod: 'אשדוד',
  rehovot: 'רחובות',
  'bet shemesh': 'בית שמש',
  givatayim: 'גבעתיים',
};

export function clientIp(request: FastifyRequest): string {
  const fwd = request.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) return fwd.split(',')[0]?.trim() ?? request.ip;
  return request.ip;
}

function isPrivate(ip: string): boolean {
  return (
    ip === '127.0.0.1' ||
    ip === '::1' ||
    ip.startsWith('10.') ||
    ip.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ||
    ip.startsWith('::ffff:127.') ||
    ip.startsWith('fc') ||
    ip.startsWith('fd')
  );
}

/** Map an arbitrary city name to a store city, if we can. */
function resolveCity(name: string | null, store: DealStore): string | null {
  if (!name) return null;
  const lower = name.trim().toLowerCase();
  const alias = CITY_ALIASES[lower];
  if (alias && store.byCity.has(alias)) return alias;
  // maybe the geo service already returned the Hebrew name
  if (store.byCity.has(name.trim())) return name.trim();
  return null;
}

export async function geolocate(
  ip: string,
  store: DealStore,
  fallbackCity: string,
): Promise<GeoResult> {
  if (isPrivate(ip)) {
    return { city: fallbackCity, detectedCity: null, detectedCountry: null };
  }
  try {
    const res = await fetch(
      `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,country,city`,
      {
        signal: AbortSignal.timeout(3000),
      },
    );
    if (res.ok) {
      const body = (await res.json()) as { status?: string; city?: string; country?: string };
      if (body.status === 'success') {
        const resolved = resolveCity(body.city ?? null, store);
        return {
          city: resolved ?? fallbackCity,
          detectedCity: body.city ?? null,
          detectedCountry: body.country ?? null,
        };
      }
    }
  } catch {
    // network/timeout/rate-limit — fall through
  }
  return { city: fallbackCity, detectedCity: null, detectedCountry: null };
}
