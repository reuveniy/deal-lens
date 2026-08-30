import type { NeighborhoodStat } from '@deallens/shared';
import { useTranslation } from 'react-i18next';

interface AreaHeatmapProps {
  neighborhoods: NeighborhoodStat[];
  metric?: 'ppsqm' | 'price';
}

// Area-level heatmap: neighborhoods colored by ₪/sqm (green ramp). Honest for
// Phase 1 — deal records carry no coordinates, so this is a choropleth of areas,
// not a street map (real geocoding is Phase 2, per the spec).
function ramp(t: number): string {
  // t in [0,1] → primary-tint (#E6F4EE) to primary-strong (#0B7F59)
  const lerp = (a: number, b: number) => Math.round(a + (b - a) * t);
  const r = lerp(0xe6, 0x0b);
  const g = lerp(0xf4, 0x7f);
  const b = lerp(0xee, 0x59);
  return `rgb(${r}, ${g}, ${b})`;
}

export function AreaHeatmap({ neighborhoods, metric = 'ppsqm' }: AreaHeatmapProps) {
  const { t } = useTranslation();
  const valued = neighborhoods.filter((n) =>
    metric === 'ppsqm' ? n.medianPpsqm !== null : n.medianPrice !== null,
  );
  if (valued.length === 0) return null;
  const values = valued.map((n) => (metric === 'ppsqm' ? n.medianPpsqm : n.medianPrice) as number);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const norm = (v: number) => (max === min ? 0.5 : (v - min) / (max - min));

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
        {valued.map((n) => {
          const v = (metric === 'ppsqm' ? n.medianPpsqm : n.medianPrice) as number;
          const tt = norm(v);
          return (
            <div
              key={`${n.city}-${n.neighborhood}`}
              className="flex flex-col gap-0.5 rounded-lg p-3"
              style={{ background: ramp(tt), color: tt > 0.55 ? '#fff' : '#1B2A41' }}
              title={`${n.deals} ${t('onepager.deals')}`}
            >
              <span className="text-[12.5px] font-semibold">{n.neighborhood}</span>
              <span className="font-display text-[15px] font-bold" dir="ltr">
                {v.toLocaleString('he-IL')}
                {metric === 'ppsqm' ? ' ₪/מ"ר' : ' ₪'}
              </span>
              <span className="text-[10.5px] opacity-80">
                {n.deals} {t('onepager.deals')}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-2 text-[11px] text-faint">
        <span>{min.toLocaleString('he-IL')}</span>
        <div
          className="h-2 w-32 rounded-full"
          style={{ background: `linear-gradient(90deg, ${ramp(0)}, ${ramp(1)})` }}
        />
        <span>{max.toLocaleString('he-IL')} ₪/מ"ר</span>
      </div>
    </div>
  );
}
