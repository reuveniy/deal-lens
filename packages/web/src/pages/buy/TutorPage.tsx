import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';

export function TutorPage() {
  const { t } = useTranslation();
  const q = useQuery({ queryKey: ['tutor'], queryFn: api.tutorQuestion });
  const [guess, setGuess] = useState('');
  const grade = useMutation({
    mutationFn: ({ g, a }: { g: number; a: number }) => api.tutorGrade(g, a),
  });

  const question = q.data?.question ?? null;
  const g = grade.data;

  const next = () => {
    grade.reset();
    setGuess('');
    q.refetch();
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5 px-6 py-8">
      <div>
        <h1 className="font-display text-3xl font-bold">{t('tutor.title')}</h1>
        <p className="mt-1 text-muted">{t('tutor.subtitle')}</p>
      </div>
      {question ? (
        <div className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
          <div className="font-display text-[19px] font-semibold">{question.prompt}</div>
          {!g ? (
            <div className="flex items-end gap-3">
              <label className="flex flex-1 flex-col gap-1.5">
                <span className="text-[13px] text-muted">{t('tutor.yourGuess')}</span>
                <input
                  type="number"
                  dir="ltr"
                  value={guess}
                  onChange={(e) => setGuess(e.target.value)}
                  className="rounded-lg border border-line px-3 py-2 text-[15px]"
                />
              </label>
              <button
                type="button"
                disabled={!guess}
                onClick={() => grade.mutate({ g: Number(guess), a: question.actualMedianPpsqm })}
                className="rounded-xl bg-primary px-6 py-3 font-semibold text-white disabled:opacity-50"
              >
                {t('tutor.submit')}
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <div
                className={`font-display text-2xl font-bold ${
                  g.verdict === 'spot_on'
                    ? 'text-primary-strong'
                    : g.verdict === 'close'
                      ? 'text-premium'
                      : 'text-danger'
                }`}
              >
                {t(`tutor.${g.verdict}`)}
              </div>
              <div className="text-[15px]">
                {t('tutor.actual')}: <b dir="ltr">{g.actual.toLocaleString('he-IL')} ₪</b> ·{' '}
                {t('tutor.error', { pct: g.errorPct })}
              </div>
              <div className="text-[12.5px] text-faint">
                {t('tutor.deals', { count: question.deals })}
              </div>
              <button
                type="button"
                onClick={next}
                className="mt-1 w-fit rounded-xl border border-line px-5 py-2.5 font-semibold"
              >
                {t('tutor.next')}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-line bg-surface p-4 text-[14px] text-muted">
          {t('tutor.none')}
        </div>
      )}
    </div>
  );
}
