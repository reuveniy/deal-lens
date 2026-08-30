import type { RefinanceOpportunity } from '@deallens/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import { CitySelect } from '../../components/CitySelect';
import { StatRow, fmtPriceShort } from '../../components/StatRow';

/** Refinancing radar (#27): deals whose BoI rate at purchase is now >2pp higher. */
export function RefinancePage() {
  const { t } = useTranslation();
  const [city, setCity] = useState('');
  const run = useMutation({ mutationFn: () => api.refinance({ city: city || undefined }) });
  const r = run.data;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5 px-6 py-8">
      <div>
        <h1 className="font-display text-3xl font-bold">{t('refinance.title')}</h1>
        <p className="mt-1 text-muted">{t('refinance.subtitle')}</p>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-surface p-4">
        <label className="flex flex-1 flex-col gap-1.5">
          <span className="text-[13px] text-muted">{t('refinance.city')}</span>
          <CitySelect value={city} onChange={setCity} anyLabel={t('refinance.anyCity')} />
        </label>
        <button
          type="button"
          onClick={() => run.mutate()}
          disabled={run.isPending}
          className="rounded-xl bg-primary px-6 py-3 font-semibold text-white disabled:opacity-50"
        >
          {t('refinance.scan')}
        </button>
      </div>

      {r && !r.ratesAvailable ? (
        <div className="rounded-xl border border-premium-line bg-premium-tint px-4 py-3 text-[14px] text-premium">
          {t('refinance.unavailable')}
        </div>
      ) : null}

      {r?.ratesAvailable ? (
        <div className="flex flex-col gap-4">
          <StatRow
            stats={[
              { label: t('refinance.currentRate'), value: `${r.currentRate}%` },
              {
                label: t('refinance.found'),
                value: r.totalOpportunities.toLocaleString('he-IL'),
              },
              { label: t('refinance.scanned'), value: r.scanned.toLocaleString('he-IL') },
            ]}
          />
          {r.opportunities.length === 0 ? (
            <div className="rounded-xl border border-line bg-surface p-4 text-[14px] text-muted">
              {t('refinance.none')}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {r.opportunities.map((o) => (
                <OpportunityRow key={o.deal.deal_id} opp={o} />
              ))}
            </div>
          )}
          <p className="text-[12px] text-faint">{t('refinance.note')}</p>
        </div>
      ) : null}
    </div>
  );
}

function OpportunityRow({ opp }: { opp: RefinanceOpportunity }) {
  const { t } = useTranslation();
  const d = opp.deal;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-line bg-surface px-4 py-3">
      <div className="min-w-40 flex-1">
        <div className="font-medium">
          {d.city ?? '—'}
          {d.street ? <span className="text-muted"> · {d.street}</span> : null}
        </div>
        <div className="text-[12px] text-faint">
          <span dir="ltr">{d.deal_date}</span> · {fmtPriceShort(d.price_nis)}
        </div>
      </div>
      <div className="text-[13px]">
        <span className="text-muted">{t('refinance.rateThen')}</span> <b>{opp.rateAtDeal}%</b> →{' '}
        <b>{opp.currentRate}%</b>{' '}
        <span className="rounded-full bg-primary-tint px-2 py-0.5 text-[11.5px] font-semibold text-primary-strong">
          −{opp.rateDropPct}pp
        </span>
      </div>
      <div className="text-end">
        <div className="font-display text-lg font-bold text-primary-strong">
          {opp.monthlySaving.toLocaleString('he-IL')} ₪
          <span className="text-[12px] font-normal text-muted">{t('refinance.perMonth')}</span>
        </div>
        <div className="text-[12px] text-faint">
          {t('refinance.overTerm', {
            total: fmtPriceShort(opp.totalSaving),
            months: opp.remainingMonths,
          })}
        </div>
      </div>
    </div>
  );
}
