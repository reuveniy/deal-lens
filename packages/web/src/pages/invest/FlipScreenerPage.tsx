import type { FlipOpportunity, FlipScreenerInput } from '@deallens/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import { CitySelect } from '../../components/CitySelect';
import { DealsTable } from '../../components/DealsTable';
import { MarkdownLite } from '../../components/MarkdownLite';
import { StatRow } from '../../components/StatRow';

function useFmt() {
  const { i18n } = useTranslation();
  const loc = i18n.language === 'en' ? 'en-US' : 'he-IL';
  return {
    price: (n: number) => `${n.toLocaleString(loc)} ₪`,
    num: (n: number) => n.toLocaleString(loc),
    pct: (n: number) => `${n.toLocaleString(loc)}%`,
  };
}

export function OpportunityCard({ opp, rank }: { opp: FlipOpportunity; rank: number }) {
  const { t } = useTranslation();
  const fmt = useFmt();
  const d = opp.deal;
  const area = [d.city, d.neighborhood].filter(Boolean).join(' · ') || '—';
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <span className="rounded-full bg-line-soft px-2 py-0.5 text-[12px] font-semibold text-muted">
            #{rank}
          </span>
          <h3 className="font-display text-[17px] font-semibold">{area}</h3>
        </div>
        <span className="rounded-full bg-primary-tint px-2.5 py-1 text-[13px] font-bold text-primary-strong">
          {t('invest.roi')} {fmt.pct(opp.roiPct)}
        </span>
      </div>

      <div className="text-[13px] text-muted">
        {[
          d.street,
          d.rooms ? t('invest.roomsN', { n: fmt.num(d.rooms) }) : null,
          d.size_sqm ? `${fmt.num(d.size_sqm)} ${t('invest.sqm')}` : null,
          d.deal_date,
        ]
          .filter(Boolean)
          .join(' · ')}
      </div>

      <StatRow
        stats={[
          { label: t('invest.purchasePrice'), value: fmt.price(d.price_nis ?? 0) },
          {
            label: t('invest.discount'),
            value: `${fmt.pct(opp.discountPct)} ${t('invest.belowMedian')}`,
          },
          { label: t('invest.estResale'), value: fmt.price(opp.estResaleValue) },
          { label: t('invest.estProfit'), value: fmt.price(opp.estProfit) },
        ]}
      />

      <div className="text-[12.5px] text-faint">
        {t('invest.ppsqmLine', {
          deal: fmt.num(opp.dealPpsqm),
          area: fmt.num(opp.areaMedianPpsqm),
          target: fmt.num(opp.targetPpsqm),
        })}
        {' · '}
        {t('invest.costsLine', {
          reno: fmt.price(opp.renovationCost),
          tx: fmt.price(opp.transactionCosts),
        })}
      </div>

      {opp.thesisMode === 'insufficient' ? (
        <div className="rounded-xl border border-line bg-line-soft/40 p-3 text-[13.5px] text-muted">
          {t('invest.thesisInsufficient', { count: opp.areaSample })}
        </div>
      ) : opp.thesis ? (
        <div className="rounded-xl border border-primary-soft bg-surface p-3">
          <div className="mb-1.5 font-display text-[14px] font-semibold">
            {t('invest.thesisTitle')}
          </div>
          <MarkdownLite text={opp.thesis} />
          <div className="mt-2 text-[12px] text-faint">{t('invest.thesisCited')}</div>
        </div>
      ) : opp.thesisMode === 'none' ? (
        <div className="rounded-xl border border-line bg-surface p-3 text-[13px] text-muted">
          {t('invest.thesisNone')}
        </div>
      ) : null}

      <DealsTable deals={opp.comps} total={opp.areaSample} />
    </div>
  );
}

export function FlipScreenerPage() {
  const { t } = useTranslation();
  const fmt = useFmt();
  const [city, setCity] = useState('');
  const [budget, setBudget] = useState('');
  const [minRoi, setMinRoi] = useState('');
  const [visible, setVisible] = useState(2); // show 2, reveal 2 more per click
  const screen = useMutation({
    mutationFn: (i: FlipScreenerInput) => api.screener(i),
    onSuccess: () => setVisible(2),
  });

  const submit = () =>
    screen.mutate({
      city: city || undefined,
      maxBudget: budget ? Math.round(Number(budget)) : undefined,
      minRoiPct: minRoi ? Number(minRoi) : undefined,
    });

  const r = screen.data;
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5 px-6 py-8">
      <div>
        <h1 className="font-display text-3xl font-bold">{t('invest.screener.title')}</h1>
        <p className="mt-1 text-muted">{t('invest.screener.subtitle')}</p>
      </div>

      <div className="grid gap-3 rounded-2xl border border-line bg-surface p-4 md:grid-cols-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">{t('invest.city')}</span>
          <CitySelect value={city} onChange={setCity} anyLabel={t('invest.anyCity')} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">{t('invest.maxBudget')}</span>
          <input
            type="number"
            dir="ltr"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            placeholder={t('invest.anyBudget')}
            className="rounded-lg border border-line px-3 py-2 text-[15px]"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">{t('invest.minRoi')}</span>
          <input
            type="number"
            dir="ltr"
            value={minRoi}
            onChange={(e) => setMinRoi(e.target.value)}
            placeholder={t('invest.anyRoi')}
            className="rounded-lg border border-line px-3 py-2 text-[15px]"
          />
        </label>
        <div className="flex items-end">
          <button
            type="button"
            onClick={submit}
            disabled={screen.isPending}
            className="w-full rounded-xl bg-primary px-6 py-3 font-semibold text-white disabled:opacity-50"
          >
            {screen.isPending ? t('invest.scanning') : t('invest.scan')}
          </button>
        </div>
      </div>

      <p className="text-[12.5px] text-faint">{t('invest.method')}</p>

      {screen.isError ? (
        <div className="rounded-lg border border-danger-line bg-danger-tint px-4 py-3 text-[14px] text-danger">
          {t('common.error')}
        </div>
      ) : r ? (
        r.opportunities.length === 0 ? (
          <div className="rounded-xl border border-line bg-surface p-4 text-[14px] text-muted">
            {t('invest.none')}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="text-[13px] text-muted">
              {t('invest.summary', {
                found: fmt.num(r.totalOpportunities),
                scanned: fmt.num(r.candidatesScanned),
                areas: fmt.num(r.areasCovered),
              })}
            </div>
            {r.opportunities.slice(0, visible).map((opp, i) => (
              <OpportunityCard key={opp.deal.deal_id} opp={opp} rank={i + 1} />
            ))}
            {visible < r.opportunities.length ? (
              <button
                type="button"
                onClick={() => setVisible((v) => v + 2)}
                className="mx-auto w-fit rounded-xl border border-line px-6 py-2.5 text-[14px] font-medium text-muted hover:border-primary-soft"
              >
                {t('invest.more')}
              </button>
            ) : null}
          </div>
        )
      ) : null}
    </div>
  );
}
