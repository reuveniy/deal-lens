import type { RenovationInput, RenovationResult } from '@deallens/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import { DealsTable } from '../../components/DealsTable';
import { MarkdownLite } from '../../components/MarkdownLite';

function useFmt() {
  const { i18n } = useTranslation();
  const loc = i18n.language === 'en' ? 'en-US' : 'he-IL';
  return {
    price: (n: number | null) => (n === null ? '—' : `${n.toLocaleString(loc)} ₪`),
    num: (n: number) => n.toLocaleString(loc),
    pct: (n: number | null) => (n === null ? '—' : `${n > 0 ? '+' : ''}${n.toLocaleString(loc)}%`),
  };
}

export function RenovationPage() {
  const { t } = useTranslation();
  const fmt = useFmt();
  // Only cities with enough renovated + unrenovated data are offered.
  const cities = useQuery({
    queryKey: ['renovation-cities'],
    queryFn: api.renovationCities,
    staleTime: 5 * 60_000,
  });
  const [city, setCity] = useState('');
  useEffect(() => {
    const first = cities.data?.cities[0]?.value;
    if (!city && first) setCity(first);
  }, [cities.data, city]);
  const [rooms, setRooms] = useState('');
  const reno = useMutation({ mutationFn: (input: RenovationInput) => api.renovation(input) });

  const submit = () => reno.mutate({ city, ...(rooms ? { rooms: Number(rooms) } : {}) });

  const r: RenovationResult | undefined = reno.data;
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 px-6 py-8">
      <div>
        <h1 className="font-display text-3xl font-bold">{t('sell.renovation.title')}</h1>
        <p className="mt-1 text-muted">{t('sell.renovation.subtitle')}</p>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-surface p-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">{t('sell.renovation.city')}</span>
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full rounded-lg border border-line px-3 py-2 text-[15px]"
          >
            {(cities.data?.cities ?? []).map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">{t('sell.renovation.rooms')}</span>
          <input
            type="number"
            dir="ltr"
            value={rooms}
            onChange={(e) => setRooms(e.target.value)}
            placeholder={t('sell.renovation.anyRooms')}
            className="rounded-lg border border-line px-3 py-2 text-[15px]"
          />
        </label>
        <button
          type="button"
          onClick={submit}
          disabled={reno.isPending}
          className="rounded-xl bg-primary px-6 py-3 font-semibold text-white disabled:opacity-50"
        >
          {reno.isPending ? t('sell.renovation.loading') : t('sell.renovation.button')}
        </button>
      </div>

      {reno.isError ? (
        <div className="rounded-lg border border-danger-line bg-danger-tint px-4 py-3 text-[14px] text-danger">
          {t('common.error')}
        </div>
      ) : null}

      {r ? (
        r.enoughData ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-3">
              <Stat label={t('sell.renovation.uplift')} value={fmt.pct(r.upliftPct)} />
              <Stat
                label={t('sell.renovation.gap')}
                value={
                  r.upliftPpsqm !== null
                    ? `${fmt.price(r.upliftPpsqm)}/${t('sell.renovation.sqm')}`
                    : '—'
                }
              />
              <Stat label={t('sell.renovation.example')} value={fmt.price(r.exampleUplift)} />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Cohort
                title={t('sell.renovation.renovatedCohort')}
                median={r.renovatedMedianPpsqm}
                count={r.renovatedCount}
              />
              <Cohort
                title={t('sell.renovation.unrenovatedCohort')}
                median={r.unrenovatedMedianPpsqm}
                count={r.unrenovatedCount}
              />
            </div>

            {r.narrative ? (
              <div className="rounded-xl border border-primary-soft bg-surface p-4">
                <div className="mb-2 font-display text-[16px] font-semibold">
                  {t('sell.renovation.narrativeTitle')}
                </div>
                <MarkdownLite text={r.narrative} />
                <div className="mt-2 text-[12px] text-faint">{t('sell.renovation.cited')}</div>
              </div>
            ) : null}

            <div className="flex flex-col gap-2">
              <div className="text-[13px] font-semibold text-muted">
                {t('sell.renovation.renovatedSamples')}
              </div>
              <DealsTable deals={r.sampleRenovated} total={r.renovatedCount} />
            </div>
            <div className="flex flex-col gap-2">
              <div className="text-[13px] font-semibold text-muted">
                {t('sell.renovation.unrenovatedSamples')}
              </div>
              <DealsTable deals={r.sampleUnrenovated} total={r.unrenovatedCount} />
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-line bg-surface p-4 text-[14px] text-muted">
            {t('sell.renovation.notEnough', {
              renovated: fmt.num(r.renovatedCount),
              unrenovated: fmt.num(r.unrenovatedCount),
            })}
          </div>
        )
      ) : null}

      <div className="text-[12px] text-faint">{t('sell.renovation.note')}</div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-4 py-3">
      <div className="text-[12px] text-muted">{label}</div>
      <div className="mt-0.5 font-display text-xl font-bold">{value}</div>
    </div>
  );
}

function Cohort({
  title,
  median,
  count,
}: {
  title: string;
  median: number | null;
  count: number;
}) {
  const { t } = useTranslation();
  const fmt = useFmt();
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="text-[13px] font-semibold text-muted">{title}</div>
      <div className="mt-1 font-display text-2xl font-bold">
        {median !== null ? `${fmt.price(median)}/${t('sell.renovation.sqm')}` : '—'}
      </div>
      <div className="mt-0.5 text-[12px] text-faint">
        {t('sell.renovation.dealsN', { n: fmt.num(count) })}
      </div>
    </div>
  );
}
