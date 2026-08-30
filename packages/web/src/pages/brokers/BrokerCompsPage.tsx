import type { BrokerCompsResult, CompsAttributes } from '@deallens/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import { DealsTable } from '../../components/DealsTable';
import { MarkdownLite } from '../../components/MarkdownLite';
import { StatRow, fmtPriceShort } from '../../components/StatRow';

// The subject attributes the compile step is allowed to extract, in display
// order. Rendered as chips so the broker sees exactly what was understood.
const ATTR_KEYS: (keyof CompsAttributes)[] = [
  'city',
  'neighborhood',
  'property_type',
  'rooms',
  'size_sqm',
  'year_built',
  'condition',
  'has_safe_room',
  'has_elevator',
  'has_parking',
  'has_balcony',
];

export function BrokerCompsPage() {
  const { t } = useTranslation();
  const [description, setDescription] = useState('');
  const gen = useMutation({ mutationFn: (d: string) => api.brokerComps(d) });

  const submit = () => {
    const trimmed = description.trim();
    if (!trimmed) return;
    gen.mutate(trimmed);
  };

  const r: BrokerCompsResult | undefined = gen.data;
  const chips = r ? attrChips(r.spec) : [];

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 px-6 py-8">
      <div>
        <h1 className="font-display text-3xl font-bold">{t('brokers.comps.title')}</h1>
        <p className="mt-1 text-muted">{t('brokers.comps.subtitle')}</p>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">{t('brokers.comps.descLabel')}</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t('brokers.comps.placeholder')}
            rows={4}
            maxLength={1000}
            className="w-full resize-y rounded-lg border border-line px-3 py-2 text-[15px] outline-none focus:border-primary"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={submit}
            disabled={gen.isPending || description.trim().length === 0}
            className="rounded-xl bg-primary px-6 py-3 font-semibold text-white disabled:opacity-50"
          >
            {gen.isPending ? t('brokers.comps.generating') : t('brokers.comps.generate')}
          </button>
          <button
            type="button"
            onClick={() => {
              setDescription(t('brokers.comps.example'));
            }}
            className="rounded-full bg-line-soft px-3 py-1 text-[12.5px] text-muted hover:text-ink"
          >
            {t('brokers.comps.tryExample')}
          </button>
        </div>
      </div>

      {gen.isError ? (
        <div className="rounded-lg border border-danger-line bg-danger-tint px-4 py-3 text-[14px] text-danger">
          {t('common.error')}
        </div>
      ) : null}

      {r ? (
        <div className="flex flex-col gap-4">
          {r.mode === 'fallback' ? (
            <div className="rounded-lg border border-premium-line bg-premium-tint px-3 py-2 text-[12.5px]">
              {t('brokers.comps.fallbackBanner')}
            </div>
          ) : null}

          <div className="rounded-xl border border-line bg-surface p-4">
            <div className="mb-2 text-[13px] text-muted">{t('brokers.comps.understood')}</div>
            {chips.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {chips.map((c) => (
                  <span
                    key={c.key}
                    className="rounded-full bg-primary-tint px-2.5 py-1 text-[12.5px] text-primary-strong"
                  >
                    <span className="opacity-70">{t(`brokers.fields.${c.key}`)}:</span> {c.value}
                  </span>
                ))}
              </div>
            ) : (
              <div className="text-[13px] text-faint">{t('brokers.comps.noAttrs')}</div>
            )}
          </div>

          {r.enoughData ? (
            <>
              <StatRow
                stats={[
                  {
                    label: t('brokers.comps.estimate'),
                    value: fmtPriceShort(r.estimatedValue),
                  },
                  {
                    label: t('brokers.comps.medianPpsqm'),
                    value:
                      r.medianPpsqm !== null ? `${r.medianPpsqm.toLocaleString('he-IL')} ₪` : '—',
                  },
                  {
                    label: t('brokers.comps.compsUsed'),
                    value: String(r.comps.length),
                  },
                ]}
              />

              {r.memo ? (
                <div className="rounded-xl border border-primary-soft bg-surface p-4">
                  <div className="mb-2 font-display text-[16px] font-semibold">
                    {t('brokers.comps.memoTitle')}
                  </div>
                  <MarkdownLite text={r.memo} />
                  <div className="mt-2 text-[12px] text-faint">{t('brokers.comps.cited')}</div>
                </div>
              ) : (
                <div className="rounded-xl border border-line bg-surface p-4 text-[14px] text-muted">
                  {t('brokers.comps.noMemo')}
                </div>
              )}

              <DealsTable deals={r.comps} total={r.compCount} />
            </>
          ) : (
            <div className="rounded-xl border border-line bg-surface p-4 text-[14px] text-muted">
              {t('brokers.comps.insufficient', { count: r.compCount })}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

interface AttrChip {
  key: string;
  value: string;
}

function attrChips(spec: CompsAttributes): AttrChip[] {
  const chips: AttrChip[] = [];
  for (const key of ATTR_KEYS) {
    const v = spec[key];
    if (v === undefined) continue;
    chips.push({ key, value: typeof v === 'boolean' ? (v ? '✓' : '✗') : String(v) });
  }
  return chips;
}
