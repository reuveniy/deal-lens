import type { AreaStats, ComparisonInput } from '@deallens/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import { CitySelect } from '../../components/CitySelect';
import { MarkdownLite } from '../../components/MarkdownLite';
import { fmtPriceShort } from '../../components/StatRow';

export function ComparePage() {
  const { t } = useTranslation();
  const [cityA, setCityA] = useState('תל אביב-יפו');
  const [cityB, setCityB] = useState('חולון');
  const cmp = useMutation({ mutationFn: (i: ComparisonInput) => api.compare(i) });
  const r = cmp.data;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5 px-6 py-8">
      <div>
        <h1 className="font-display text-3xl font-bold">{t('compare.title')}</h1>
        <p className="mt-1 text-muted">{t('compare.subtitle')}</p>
      </div>
      <div className="grid gap-3 rounded-2xl border border-line bg-surface p-4 md:grid-cols-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">{t('compare.cityA')}</span>
          <CitySelect value={cityA} onChange={setCityA} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">{t('compare.cityB')}</span>
          <CitySelect value={cityB} onChange={setCityB} />
        </label>
        <div className="flex items-end">
          <button
            type="button"
            onClick={() => cmp.mutate({ cityA, cityB })}
            disabled={cmp.isPending}
            className="rounded-xl bg-primary px-6 py-3 font-semibold text-white disabled:opacity-50"
          >
            {t('compare.compare')}
          </button>
        </div>
      </div>

      {r ? (
        <div className="flex flex-col gap-4">
          <div className="grid gap-3 md:grid-cols-2">
            <AreaCard s={r.a} t={t} />
            <AreaCard s={r.b} t={t} />
          </div>
          {r.verdict ? (
            <div className="rounded-xl border border-primary-soft bg-surface p-4">
              <div className="mb-2 font-display text-[15px] font-semibold">
                {t('compare.verdict')}
              </div>
              <MarkdownLite text={r.verdict} />
            </div>
          ) : !r.a.enoughData || !r.b.enoughData ? (
            <div className="rounded-xl border border-line bg-surface p-4 text-[14px] text-muted">
              {t('compare.notEnough')}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function AreaCard({ s, t }: { s: AreaStats; t: (k: string) => string }) {
  const Row = ({ label, value }: { label: string; value: string }) => (
    <div className="flex justify-between border-b border-line-soft py-1.5 text-[13.5px] last:border-b-0">
      <span className="text-muted">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <div className="mb-2 font-display text-[17px] font-bold">{s.label}</div>
      <Row label={t('compare.deals')} value={s.deals.toLocaleString('he-IL')} />
      <Row label={t('compare.medianPrice')} value={fmtPriceShort(s.medianPrice)} />
      <Row
        label={t('compare.medianPpsqm')}
        value={s.medianPpsqm ? `${s.medianPpsqm.toLocaleString('he-IL')} ₪` : '—'}
      />
      <Row label={t('compare.medianRooms')} value={s.medianRooms?.toLocaleString('he-IL') ?? '—'} />
      <Row label={t('compare.medianSize')} value={s.medianSize?.toLocaleString('he-IL') ?? '—'} />
    </div>
  );
}
