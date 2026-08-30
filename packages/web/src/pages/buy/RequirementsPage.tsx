import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import { DealsTable } from '../../components/DealsTable';
import { MarkdownLite } from '../../components/MarkdownLite';
import { StatRow, fmtPriceShort } from '../../components/StatRow';

export function RequirementsPage() {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const run = useMutation({ mutationFn: (v: string) => api.requirements(v) });
  const r = run.data;
  const chips = r ? Object.entries(r.spec).map(([k, v]) => `${k}: ${String(v)}`) : [];
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5 px-6 py-8">
      <div>
        <h1 className="font-display text-3xl font-bold">{t('requirements.title')}</h1>
        <p className="mt-1 text-muted">{t('requirements.subtitle')}</p>
      </div>
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          placeholder={t('requirements.placeholder')}
          className="rounded-lg border border-line px-3 py-2 text-[15px]"
        />
        <button
          type="button"
          onClick={() => text.trim() && run.mutate(text.trim())}
          disabled={run.isPending}
          className="w-fit rounded-xl bg-primary px-6 py-3 font-semibold text-white disabled:opacity-50"
        >
          {t('requirements.translate')}
        </button>
      </div>
      {r ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] text-muted">{t('requirements.understood')}</span>
            {chips.map((c) => (
              <span
                key={c}
                className="rounded-full bg-primary-tint px-2.5 py-1 text-[12.5px] font-medium text-primary-strong"
              >
                {c}
              </span>
            ))}
          </div>
          {r.explanation ? (
            <div className="rounded-xl border border-primary-soft bg-surface p-4">
              <div className="mb-1 font-display text-[15px] font-semibold">
                {t('requirements.explanation')}
              </div>
              <MarkdownLite text={r.explanation} />
            </div>
          ) : null}
          <StatRow
            stats={[
              {
                label: t('buy.results', { total: r.result.totalMatches }),
                value: r.result.totalMatches.toLocaleString('he-IL'),
              },
              {
                label: t('buy.medianPrice'),
                value: fmtPriceShort(r.result.aggregates.medianPrice),
              },
            ]}
          />
          <DealsTable deals={r.result.deals} total={r.result.totalMatches} />
        </div>
      ) : null}
    </div>
  );
}
