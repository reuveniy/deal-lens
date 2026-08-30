import type { AskResponse } from '@deallens/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router-dom';
import { api } from '../../api/client';
import { AnswerCard } from '../../components/AnswerCard';
import { DealsTable } from '../../components/DealsTable';
import { StatRow, fmtPriceShort } from '../../components/StatRow';
import { autoSetLocaleFromText } from '../../lib/detectLocale';

export function BuyPage() {
  const { t } = useTranslation();
  const [question, setQuestion] = useState('');

  const ask = useMutation({
    mutationFn: (q: string) => api.ask(q),
  });
  const nearby = useQuery({ queryKey: ['nearby'], queryFn: api.nearby, staleTime: 5 * 60_000 });

  const submit = (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    autoSetLocaleFromText(trimmed); // match the UI language to the query's
    setQuestion(trimmed);
    ask.mutate(trimmed);
  };

  const examples = [t('buy.example1'), t('buy.example2'), t('buy.example3')];
  const response: AskResponse | undefined = ask.data;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5 px-6 py-8">
      <h1 className="font-display text-3xl font-bold">{t('buy.title')}</h1>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(question);
        }}
        className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3 shadow-sm"
      >
        <div className="flex gap-2">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={t('buy.askPlaceholder')}
            className="grow rounded-xl border border-line px-4 py-3 text-[15px] outline-none focus:border-primary"
          />
          <button
            type="submit"
            disabled={ask.isPending || question.trim().length === 0}
            className="rounded-xl bg-primary px-6 py-3 font-semibold text-white disabled:opacity-50"
          >
            {ask.isPending ? t('buy.asking') : t('buy.askButton')}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2 px-1">
          <span className="text-[12.5px] text-faint">{t('buy.examples')}:</span>
          {examples.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => submit(ex)}
              className="rounded-full bg-line-soft px-3 py-1 text-[12.5px] text-muted hover:text-ink"
            >
              {ex}
            </button>
          ))}
        </div>
      </form>

      {ask.isError ? (
        <div className="rounded-lg border border-danger-line bg-danger-tint px-4 py-3 text-[14px] text-danger">
          {t('common.error')}
        </div>
      ) : null}

      {ask.isPending ? (
        <div className="flex flex-col gap-3">
          <div className="h-24 animate-pulse rounded-xl border border-primary-soft bg-surface" />
          <div className="h-40 animate-pulse rounded-xl border border-line bg-surface" />
        </div>
      ) : response ? (
        <div className="flex flex-col gap-4">
          <AnswerCard response={response} />
          <DealsTable deals={response.result.deals} total={response.result.totalMatches} />
        </div>
      ) : nearby.data && nearby.data.city ? (
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline gap-2">
            <h2 className="font-display text-xl font-semibold">{t('buy.nearbyTitle')}</h2>
            <span className="text-[12.5px] text-faint">
              {nearby.data.detectedCity
                ? t('buy.nearbyDetected', { city: nearby.data.detectedCity })
                : t('buy.nearbyFallback', { city: nearby.data.city })}
            </span>
          </div>
          <StatRow
            stats={[
              {
                label: t('buy.medianPrice'),
                value: fmtPriceShort(nearby.data.result.aggregates.medianPrice),
              },
              {
                label: t('buy.medianPpsqm'),
                value: nearby.data.result.aggregates.medianPpsqm
                  ? `${nearby.data.result.aggregates.medianPpsqm.toLocaleString('he-IL')} ₪`
                  : '—',
              },
            ]}
          />
          <DealsTable deals={nearby.data.result.deals} total={nearby.data.result.totalMatches} />
          <RouterLink
            to={`/buy/city/${encodeURIComponent(nearby.data.city)}`}
            className="text-[14px] font-semibold text-primary hover:text-primary-strong"
          >
            {t('buy.viewOnePager', { city: nearby.data.city })}
          </RouterLink>
        </section>
      ) : null}
    </div>
  );
}
