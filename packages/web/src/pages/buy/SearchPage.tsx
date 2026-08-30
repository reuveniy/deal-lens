import type { NeighborhoodStat, QueryResult, QuerySpec } from '@deallens/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import { AreaHeatmap } from '../../components/AreaHeatmap';
import { CitySelect } from '../../components/CitySelect';
import { DealsTable } from '../../components/DealsTable';
import { StatRow, fmtPriceShort } from '../../components/StatRow';

export function SearchPage() {
  const { t } = useTranslation();
  const [city, setCity] = useState('');
  const [roomsMin, setRoomsMin] = useState('');
  const [roomsMax, setRoomsMax] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [monthsBack, setMonthsBack] = useState('');
  const [amenities, setAmenities] = useState<Record<string, boolean>>({});

  const search = useMutation({ mutationFn: (spec: QuerySpec) => api.query(spec) });
  // one-pager gives us neighborhood rollups for the heatmap when a city is set
  const onePager = useQuery({
    queryKey: ['onepager', city],
    queryFn: () => api.onePager(city),
    enabled: city !== '',
  });

  const toggle = (k: string) => setAmenities((a) => ({ ...a, [k]: !a[k] }));

  const apply = () => {
    const spec: QuerySpec = {};
    if (city) spec.city = city;
    if (roomsMin) spec.rooms_min = Number(roomsMin);
    if (roomsMax) spec.rooms_max = Number(roomsMax);
    if (priceMax) spec.price_max = Math.round(Number(priceMax));
    if (monthsBack) spec.months_back = Number(monthsBack);
    if (amenities.safeRoom) spec.has_safe_room = true;
    if (amenities.elevator) spec.has_elevator = true;
    if (amenities.parking) spec.has_parking = true;
    search.mutate(spec);
  };

  const r: QueryResult | undefined = search.data;
  const neighborhoods: NeighborhoodStat[] = onePager.data?.neighborhoods ?? [];

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5 px-6 py-8">
      <div>
        <h1 className="font-display text-3xl font-bold">{t('search.title')}</h1>
        <p className="mt-1 text-muted">{t('search.subtitle')}</p>
      </div>

      <div className="grid gap-3 rounded-2xl border border-line bg-surface p-4 md:grid-cols-3">
        <Field label={t('search.city')}>
          <CitySelect value={city} onChange={setCity} anyLabel={t('search.anyCity')} />
        </Field>
        <Field label={t('search.roomsMin')}>
          <input
            type="number"
            dir="ltr"
            value={roomsMin}
            onChange={(e) => setRoomsMin(e.target.value)}
            className="inp"
          />
        </Field>
        <Field label={t('search.roomsMax')}>
          <input
            type="number"
            dir="ltr"
            value={roomsMax}
            onChange={(e) => setRoomsMax(e.target.value)}
            className="inp"
          />
        </Field>
        <Field label={t('search.priceMax')}>
          <input
            type="number"
            dir="ltr"
            value={priceMax}
            onChange={(e) => setPriceMax(e.target.value)}
            className="inp"
          />
        </Field>
        <Field label={t('search.monthsBack')}>
          <select
            value={monthsBack}
            onChange={(e) => setMonthsBack(e.target.value)}
            className="inp"
          >
            <option value="">{t('search.anyTime')}</option>
            <option value="12">{t('search.last12')}</option>
            <option value="24">{t('search.last24')}</option>
          </select>
        </Field>
        <Field label={t('search.amenities')}>
          <div className="flex flex-wrap gap-1.5">
            {(['safeRoom', 'elevator', 'parking'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => toggle(k)}
                className={`rounded-full border px-3 py-1.5 text-[13px] ${
                  amenities[k]
                    ? 'border-primary bg-primary-tint font-semibold text-primary-strong'
                    : 'border-line text-muted'
                }`}
              >
                {t(`search.${k}`)}
              </button>
            ))}
          </div>
        </Field>
        <div className="md:col-span-3">
          <button
            type="button"
            onClick={apply}
            disabled={search.isPending}
            className="rounded-xl bg-primary px-6 py-3 font-semibold text-white disabled:opacity-50"
          >
            {t('search.apply')}
          </button>
        </div>
      </div>

      {city && neighborhoods.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className="font-display text-lg font-semibold">{t('search.heatmap')}</h2>
          <AreaHeatmap neighborhoods={neighborhoods} />
        </section>
      ) : null}

      {r ? (
        <div className="flex flex-col gap-4">
          <StatRow
            stats={[
              { label: t('buy.results', { total: r.totalMatches }), value: '' },
              { label: t('buy.medianPrice'), value: fmtPriceShort(r.aggregates.medianPrice) },
              {
                label: t('buy.medianPpsqm'),
                value: r.aggregates.medianPpsqm
                  ? `${r.aggregates.medianPpsqm.toLocaleString('he-IL')} ₪`
                  : '—',
              },
            ].filter((s) => s.label)}
          />
          <DealsTable deals={r.deals} total={r.totalMatches} />
        </div>
      ) : null}

      <style>
        {
          '.inp{width:100%;border:1px solid var(--color-line);border-radius:8px;padding:8px 12px;font-size:15px}'
        }
      </style>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] text-muted">{label}</span>
      {children}
    </label>
  );
}
