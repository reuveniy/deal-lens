import type { RequirementTradeoff } from '@deallens/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import { DealsTable } from '../../components/DealsTable';
import { MarkdownLite } from '../../components/MarkdownLite';
import { autoSetLocaleFromText } from '../../lib/detectLocale';

/** Human value for a compiled criterion (₪ budgets, booleans, plain values). */
function fmtValue(
  field: string,
  value: string | number | boolean,
  t: (k: string) => string,
): string {
  if (typeof value === 'boolean') return value ? t('common.yes') : t('common.no');
  if (typeof value === 'number' && (field === 'price_min' || field === 'price_max')) {
    return `${value.toLocaleString()} ₪`;
  }
  return String(value);
}

export function RequirementsPage() {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const run = useMutation({ mutationFn: (v: string) => api.requirements(v) });
  const r = run.data;

  const fieldLabel = (field: string) => t(`requirements.fields.${field}`, field);
  const criteria = r ? Object.entries(r.spec).filter(([, v]) => v !== undefined && v !== null) : [];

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
          onClick={() => {
            const v = text.trim();
            if (!v) return;
            autoSetLocaleFromText(v);
            run.mutate(v);
          }}
          disabled={run.isPending}
          className="w-fit rounded-xl bg-primary px-6 py-3 font-semibold text-white disabled:opacity-50"
        >
          {t('requirements.translate')}
        </button>
      </div>

      {r ? (
        <div className="flex flex-col gap-4">
          {/* Compiled criteria — the "translation" of the free text */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] text-muted">{t('requirements.understood')}</span>
            {criteria.map(([k, v]) => (
              <span
                key={k}
                className="rounded-full bg-primary-tint px-2.5 py-1 text-[12.5px] font-medium text-primary-strong"
              >
                {fieldLabel(k)}: {fmtValue(k, v as string | number | boolean, t)}
              </span>
            ))}
          </div>

          {/* Headline: how many match everything */}
          <div
            className={`rounded-xl border px-4 py-3 font-display text-[16px] font-semibold ${
              r.baseMatches > 0
                ? 'border-primary-soft bg-primary-tint text-primary-strong'
                : 'border-premium-line bg-premium-tint text-premium'
            }`}
          >
            {r.baseMatches > 0
              ? t('requirements.allMatch', { count: r.baseMatches })
              : t('requirements.noneMatch')}
          </div>

          {r.explanation ? (
            <div className="rounded-xl border border-primary-soft bg-surface p-4">
              <div className="mb-1 font-display text-[15px] font-semibold">
                {t('requirements.explanation')}
              </div>
              <MarkdownLite text={r.explanation} />
            </div>
          ) : null}

          {/* Trade-off table — the feature that sets this apart from ask-the-deals */}
          {r.tradeoffs.length > 0 ? (
            <div className="rounded-xl border border-line bg-surface p-4">
              <div className="font-display text-[15px] font-semibold">
                {t('requirements.tradeoffs')}
              </div>
              <div className="mt-0.5 text-[12.5px] text-faint">
                {t('requirements.tradeoffHint')}
              </div>
              <ul className="mt-3 flex flex-col gap-1.5">
                {r.tradeoffs.map((tr: RequirementTradeoff) => (
                  <li
                    key={tr.field}
                    className="flex items-center gap-2 rounded-lg border border-line-soft px-3 py-2 text-[14px]"
                  >
                    <span className="text-muted">{t('requirements.drop')}</span>
                    <span className="font-medium">
                      {fieldLabel(tr.field)}
                      <span className="text-faint"> ({fmtValue(tr.field, tr.value, t)})</span>
                    </span>
                    <span
                      className={`ms-auto rounded-full px-2.5 py-1 text-[12.5px] font-semibold ${
                        tr.unlocked > 0
                          ? 'bg-primary-tint text-primary-strong'
                          : 'bg-line-soft text-faint'
                      }`}
                    >
                      {tr.unlocked > 0
                        ? t('requirements.unlocks', { count: tr.unlocked })
                        : t('requirements.noUnlock')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {/* The actual matching deals (when any match everything) */}
          {r.result.deals.length > 0 ? (
            <DealsTable deals={r.result.deals} total={r.result.totalMatches} />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
