import type { RetroYear, RetrospectiveResult } from '@deallens/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import { CitySelect } from '../../components/CitySelect';
import { MarkdownLite } from '../../components/MarkdownLite';

function useFmt() {
  const { i18n } = useTranslation();
  const loc = i18n.language === 'en' ? 'en-US' : 'he-IL';
  return {
    price: (n: number | null) => (n === null ? '—' : `${n.toLocaleString(loc)} ₪`),
    num: (n: number) => n.toLocaleString(loc),
    pct: (n: number) => `${n > 0 ? '+' : ''}${n.toLocaleString(loc)}%`,
  };
}

/** A dependency-free horizontal bar of per-year median ₪/sqm. */
function YearBars({ years }: { years: RetroYear[] }) {
  const { t } = useTranslation();
  const fmt = useFmt();
  const counted = years.filter((y) => y.medianPpsqm !== null);
  const max = Math.max(1, ...counted.map((y) => y.medianPpsqm as number));
  return (
    <div className="flex flex-col gap-2">
      {years.map((y) => {
        const w = y.medianPpsqm !== null ? Math.round((y.medianPpsqm / max) * 100) : 0;
        return (
          <div key={y.year} className="flex items-center gap-3">
            <span className="w-12 shrink-0 text-end font-display text-[13px] font-semibold tabular-nums">
              {y.year}
            </span>
            <div className="relative h-7 flex-1 overflow-hidden rounded-md bg-line-soft">
              <div
                className={`h-full rounded-md ${y.enoughData ? 'bg-primary' : 'bg-line'}`}
                style={{ inlineSize: `${w}%` }}
              />
              <span className="absolute inset-y-0 start-2 flex items-center text-[12px] font-medium text-ink">
                {fmt.price(y.medianPpsqm)}
              </span>
            </div>
            <span className="w-16 shrink-0 text-[12px] text-faint">
              {t('sell.retro.dealsN', { n: fmt.num(y.deals) })}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function RetrospectivePage() {
  const { t } = useTranslation();
  const fmt = useFmt();
  const [city, setCity] = useState('תל אביב-יפו');
  const retro = useMutation({ mutationFn: (c: string) => api.retrospective({ city: c }) });

  const r: RetrospectiveResult | undefined = retro.data;
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 px-6 py-8">
      <div>
        <h1 className="font-display text-3xl font-bold">{t('sell.retro.title')}</h1>
        <p className="mt-1 text-muted">{t('sell.retro.subtitle')}</p>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-surface p-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">{t('sell.retro.city')}</span>
          <CitySelect value={city} onChange={setCity} />
        </label>
        <button
          type="button"
          onClick={() => retro.mutate(city)}
          disabled={retro.isPending}
          className="rounded-xl bg-primary px-6 py-3 font-semibold text-white disabled:opacity-50"
        >
          {retro.isPending ? t('sell.retro.loading') : t('sell.retro.button')}
        </button>
      </div>

      {retro.isError ? (
        <div className="rounded-lg border border-danger-line bg-danger-tint px-4 py-3 text-[14px] text-danger">
          {t('common.error')}
        </div>
      ) : null}

      {r ? (
        r.enoughData ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-3">
              <Stat
                label={t('sell.retro.change')}
                value={r.changePct !== null ? fmt.pct(r.changePct) : '—'}
              />
              <Stat label={t('sell.retro.span')} value={`${r.firstYear}–${r.lastYear}`} />
              <Stat label={t('sell.retro.totalDeals')} value={fmt.num(r.totalDeals)} />
            </div>

            <div className="rounded-2xl border border-line bg-surface p-4">
              <div className="mb-3 font-display text-[15px] font-semibold">
                {t('sell.retro.chartTitle')}
              </div>
              <YearBars years={[...r.years].sort((a, b) => b.year - a.year)} />
            </div>

            {r.narrative ? (
              <div className="rounded-xl border border-primary-soft bg-surface p-4">
                <div className="mb-2 font-display text-[16px] font-semibold">
                  {t('sell.retro.narrativeTitle')}
                </div>
                <MarkdownLite text={r.narrative} />
                <div className="mt-2 text-[12px] text-faint">{t('sell.retro.cited')}</div>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="rounded-xl border border-line bg-surface p-4 text-[14px] text-muted">
            {t('sell.retro.notEnough', { count: r.countedYears })}
          </div>
        )
      ) : null}

      <div className="text-[12px] text-faint">{t('sell.retro.note')}</div>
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
