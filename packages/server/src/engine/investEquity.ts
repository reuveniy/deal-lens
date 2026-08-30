import {
  type Deal,
  type EquityLead,
  type EquityRadarInput,
  type EquityRadarResult,
  MIN_SAMPLE,
  isPriceable,
} from '@deallens/shared';
import { median } from './stats.ts';
import type { DealStore } from './store.ts';

// Equity-radar constants (documented, deterministic — the model never sets these).
/** default "long hold" floor, in years, when the caller gives none */
const DEFAULT_MIN_YEARS_HELD = 8;
/** a lead must show at least this much estimated appreciation to be meaningful */
const MIN_GAIN_PCT = 20;
// Above this, the "gain" is almost certainly a pricing anomaly — the original
// sale was a partial/related-party/nominal transfer, not an arm's-length
// purchase — so the equity estimate is meaningless. Real long-hold appreciation
// in Israel is high but not this high; drop these outright.
const MAX_GAIN_PCT = 500;
/** how many ranked leads the radar returns (the UI pages through them) */
const DISPLAY_LIMIT = 12;
// A residential unit is not thousands of sqm. Above this, the "asset" is a
// whole building / land parcel whose area-median × size estimate is meaningless
// (e.g. a 3,400 sqm record giving a 170M "value"); exclude it from the radar.
const MAX_ASSET_SQM = 1000;
const MS_PER_YEAR = 365.25 * 24 * 60 * 60 * 1000;

/**
 * The nadlan base asset id: prior sales of one asset share the base deal_id with
 * a `-P1`/`-P2` suffix (transform/nadlan.ts). Stripping the suffix groups every
 * recorded sale of the same physical asset together.
 */
export function baseAssetId(dealId: string): string {
  return dealId.replace(/-P\d+$/, '');
}

function ppsqmOf(d: Deal): number {
  return d.price_per_sqm_calc ?? (d.price_nis as number) / (d.size_sqm as number);
}

interface AreaStat {
  medianPpsqm: number | null;
  sample: number;
}

/**
 * Deterministic equity radar (#22): group each asset's sales by base deal_id,
 * take the earliest recorded purchase, estimate the asset's current value from
 * its area's median ₪/sqm × size, and surface long-held, high-equity assets as
 * acquisition leads. Ranked enoughData-first then equity-gain-desc. Pure over
 * the store — the templated thesis is layered on in the route and never changes
 * a number here. `now` is injectable so years-held is testable.
 */
export function screenEquity(
  store: DealStore,
  input: EquityRadarInput,
  now: Date = new Date(),
): EquityRadarResult {
  const minYearsHeld = input.minYearsHeld ?? DEFAULT_MIN_YEARS_HELD;
  const nowMs = now.getTime();

  // 1. per-area price stats (city + neighborhood cohort) over priceable deals.
  const areaLists = new Map<string, Deal[]>();
  for (const d of store.deals) {
    if (!d.city || !isPriceable(d)) continue;
    const key = `${d.city} ${d.neighborhood ?? ''}`;
    const list = areaLists.get(key);
    if (list) list.push(d);
    else areaLists.set(key, [d]);
  }
  const areaStats = new Map<string, AreaStat>();
  for (const [key, list] of areaLists) {
    areaStats.set(key, { medianPpsqm: median(list.map(ppsqmOf)), sample: list.length });
  }

  // 2. group every sale by its base asset id.
  const assets = new Map<string, Deal[]>();
  for (const d of store.deals) {
    const key = baseAssetId(d.deal_id);
    const list = assets.get(key);
    if (list) list.push(d);
    else assets.set(key, [d]);
  }

  const leads: EquityLead[] = [];
  let assetsWithHistory = 0;
  let scanned = 0;
  const areasTouched = new Set<string>();

  for (const [assetKey, sales] of assets) {
    // an asset "has a prior sale" only when more than one sale is recorded.
    if (sales.length < 2) continue;
    assetsWithHistory++;

    // the asset's latest/base record carries the shared physical attributes.
    const asset = sales.find((s) => s.deal_id === assetKey) ?? latestByDate(sales);
    if (input.city !== undefined && asset.city !== input.city) continue;
    const size = asset.size_sqm;
    if (asset.city === null || size === null || size <= 0 || size > MAX_ASSET_SQM) continue;

    // The CURRENT owner acquired at the MOST RECENT sale — that is the purchase
    // whose equity they hold. A lead is an owner who has held a long time (their
    // purchase is old) and built equity since; an asset that traded recently is
    // therefore not long-held and its recent price is its real value, so it is
    // filtered out by the years-held check below.
    const priceableSales = sales.filter(isPriceable);
    if (priceableSales.length === 0) continue;
    const original = latestByDate(priceableSales);
    const originalPrice = original.price_nis as number;
    const originalDate = original.deal_date as string;

    const areaKey = `${asset.city} ${asset.neighborhood ?? ''}`;
    const stat = areaStats.get(areaKey);
    if (!stat || stat.medianPpsqm === null || stat.medianPpsqm <= 0) continue;

    // round the median first so the exposed ₪/sqm × size reconciles exactly with
    // the estimate shown to the user (grounding: the numbers must add up).
    const areaMedianPpsqm = Math.round(stat.medianPpsqm);
    const estCurrentValue = Math.round(areaMedianPpsqm * size);
    const yearsHeld = Math.round(((nowMs - Date.parse(originalDate)) / MS_PER_YEAR) * 10) / 10;
    const equityGain = estCurrentValue - originalPrice;
    const gainPct = Math.round((equityGain / originalPrice) * 1000) / 10;

    scanned++;
    areasTouched.add(areaKey);

    // long hold + a meaningful, positive appreciation; drop anomalous gains.
    if (yearsHeld < minYearsHeld) continue;
    if (equityGain <= 0 || gainPct < MIN_GAIN_PCT || gainPct > MAX_GAIN_PCT) continue;

    leads.push({
      asset,
      originalDeal: original,
      originalPrice,
      originalYear: Number.parseInt(originalDate.slice(0, 4), 10),
      yearsHeld,
      salesCount: sales.length,
      areaMedianPpsqm,
      estCurrentValue,
      equityGain,
      gainPct,
      areaSample: stat.sample,
      enoughData: stat.sample >= MIN_SAMPLE,
      thesis: null,
      thesisMode: 'none',
    });
  }

  // 3. rank: trustworthy (enough data) first, then equity gain desc, then gain %.
  leads.sort((a, b) => {
    if (a.enoughData !== b.enoughData) return a.enoughData ? -1 : 1;
    if (b.equityGain !== a.equityGain) return b.equityGain - a.equityGain;
    return b.gainPct - a.gainPct;
  });

  return {
    input,
    leads: leads.slice(0, DISPLAY_LIMIT),
    assetsWithHistory,
    scanned,
    areasCovered: areasTouched.size,
    totalLeads: leads.length,
  };
}

function latestByDate(deals: Deal[]): Deal {
  return deals.reduce((a, b) => ((a.deal_date ?? '') >= (b.deal_date ?? '') ? a : b));
}
