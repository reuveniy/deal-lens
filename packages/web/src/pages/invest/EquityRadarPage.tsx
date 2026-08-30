import type { EquityLead, EquityRadarInput } from '@deallens/shared';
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

export function LeadCard({ lead, rank }: { lead: EquityLead; rank: number }) {
  const { t } = useTranslation();
  const fmt = useFmt();
  const d = lead.asset;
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
          +{fmt.pct(lead.gainPct)}
        </span>
      </div>

      <div className="text-[13px] text-muted">
        {[
          d.street,
          d.rooms ? t('invest.roomsN', { n: fmt.num(d.rooms) }) : null,
          d.size_sqm ? `${fmt.num(d.size_sqm)} ${t('invest.sqm')}` : null,
          t('invest.equity.boughtIn', { year: lead.originalYear }),
        ]
          .filter(Boolean)
          .join(' · ')}
      </div>

      <StatRow
        stats={[
          { label: t('invest.equity.originalPrice'), value: fmt.price(lead.originalPrice) },
          {
            label: t('invest.equity.yearsHeld'),
            value: t('invest.equity.yearsN', { n: fmt.num(lead.yearsHeld) }),
          },
          { label: t('invest.equity.estCurrentValue'), value: fmt.price(lead.estCurrentValue) },
          { label: t('invest.equity.equityGain'), value: fmt.price(lead.equityGain) },
        ]}
      />

      <div className="text-[12.5px] text-faint">
        {t('invest.equity.estLine', {
          size: fmt.num(d.size_sqm ?? 0),
          ppsqm: fmt.num(lead.areaMedianPpsqm),
          sales: fmt.num(lead.salesCount),
        })}
      </div>

      {lead.thesisMode === 'insufficient' ? (
        <div className="rounded-xl border border-line bg-line-soft/40 p-3 text-[13.5px] text-muted">
          {t('invest.equity.thesisInsufficient', { count: lead.areaSample })}
        </div>
      ) : lead.thesis ? (
        <div className="rounded-xl border border-primary-soft bg-surface p-3">
          <div className="mb-1.5 font-display text-[14px] font-semibold">
            {t('invest.equity.thesisTitle')}
          </div>
          <MarkdownLite text={lead.thesis} />
          <div className="mt-2 text-[12px] text-faint">{t('invest.equity.thesisCited')}</div>
        </div>
      ) : null}

      <DealsTable deals={[lead.originalDeal, lead.asset]} total={lead.salesCount} />
    </div>
  );
}

export function EquityRadarPage() {
  const { t } = useTranslation();
  const fmt = useFmt();
  const [city, setCity] = useState('');
  const [minYears, setMinYears] = useState('');
  const [visible, setVisible] = useState(2); // show 2, reveal 2 more per click
  const radar = useMutation({
    mutationFn: (i: EquityRadarInput) => api.equity(i),
    onSuccess: () => setVisible(2),
  });

  const submit = () =>
    radar.mutate({
      city: city || undefined,
      minYearsHeld: minYears ? Number(minYears) : undefined,
    });

  const r = radar.data;
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5 px-6 py-8">
      <div>
        <h1 className="font-display text-3xl font-bold">{t('invest.equity.title')}</h1>
        <p className="mt-1 text-muted">{t('invest.equity.subtitle')}</p>
      </div>

      <div className="grid gap-3 rounded-2xl border border-line bg-surface p-4 md:grid-cols-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">{t('invest.city')}</span>
          <CitySelect value={city} onChange={setCity} anyLabel={t('invest.anyCity')} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">{t('invest.equity.minYears')}</span>
          <input
            type="number"
            dir="ltr"
            value={minYears}
            onChange={(e) => setMinYears(e.target.value)}
            placeholder={t('invest.equity.anyYears')}
            className="rounded-lg border border-line px-3 py-2 text-[15px]"
          />
        </label>
        <div className="flex items-end">
          <button
            type="button"
            onClick={submit}
            disabled={radar.isPending}
            className="w-full rounded-xl bg-primary px-6 py-3 font-semibold text-white disabled:opacity-50"
          >
            {radar.isPending ? t('invest.equity.scanning') : t('invest.equity.scan')}
          </button>
        </div>
      </div>

      <p className="text-[12.5px] text-faint">{t('invest.equity.method')}</p>

      {radar.isError ? (
        <div className="rounded-lg border border-danger-line bg-danger-tint px-4 py-3 text-[14px] text-danger">
          {t('common.error')}
        </div>
      ) : r ? (
        r.leads.length === 0 ? (
          <div className="rounded-xl border border-line bg-surface p-4 text-[14px] text-muted">
            {t('invest.equity.none')}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="text-[13px] text-muted">
              {t('invest.equity.summary', {
                found: fmt.num(r.totalLeads),
                scanned: fmt.num(r.scanned),
                assets: fmt.num(r.assetsWithHistory),
                areas: fmt.num(r.areasCovered),
              })}
            </div>
            {r.leads.slice(0, visible).map((lead, i) => (
              <LeadCard key={lead.asset.deal_id} lead={lead} rank={i + 1} />
            ))}
            {visible < r.leads.length ? (
              <button
                type="button"
                onClick={() => setVisible((v) => v + 2)}
                className="mx-auto w-fit rounded-xl border border-line px-6 py-2.5 text-[14px] font-medium text-muted hover:border-primary-soft"
              >
                {t('invest.equity.more')}
              </button>
            ) : null}
          </div>
        )
      ) : null}
    </div>
  );
}
