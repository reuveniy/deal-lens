import type { FairDealInput } from '@deallens/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import { CitySelect } from '../../components/CitySelect';
import { FairDealCard } from '../../components/FairDealCard';
import { MarkdownLite } from '../../components/MarkdownLite';

type Side = 'a' | 'b';

const BLANK: FairDealInput = { city: 'תל אביב-יפו', rooms: 3, size_sqm: 80, askingPrice: 3000000 };

/** Deal-vs-deal duel: two specific listings scored head to head. */
export function DealDuelPage() {
  const { t } = useTranslation();
  const [a, setA] = useState<FairDealInput>(BLANK);
  const [b, setB] = useState<FairDealInput>({ ...BLANK, city: 'חולון', askingPrice: 2200000 });
  const run = useMutation({ mutationFn: () => api.duel({ a, b }) });
  const r = run.data;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5 px-6 py-8">
      <div>
        <h1 className="font-display text-3xl font-bold">{t('duel.title')}</h1>
        <p className="mt-1 text-muted">{t('duel.subtitle')}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <DealForm side="a" value={a} onChange={setA} />
        <DealForm side="b" value={b} onChange={setB} />
      </div>

      <button
        type="button"
        onClick={() => run.mutate()}
        disabled={run.isPending}
        className="w-fit rounded-xl bg-primary px-6 py-3 font-semibold text-white disabled:opacity-50"
      >
        {t('duel.compare')}
      </button>

      {r ? (
        <div className="flex flex-col gap-4">
          {r.betterValue !== 'tie' ? (
            <div className="rounded-xl border border-primary-soft bg-primary-tint px-4 py-3 font-display text-[16px] font-semibold text-primary-strong">
              {t('duel.winner', { side: t(`duel.side.${r.betterValue}`) })}
            </div>
          ) : (
            <div className="rounded-xl border border-line bg-surface px-4 py-3 text-[14px] text-muted">
              {t('duel.tie')}
            </div>
          )}
          {r.verdict ? (
            <div className="rounded-xl border border-line bg-surface p-4">
              <MarkdownLite text={r.verdict} />
            </div>
          ) : null}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-2">
              <div className="font-display text-[14px] font-semibold text-muted">
                {t('duel.side.a')}
              </div>
              <FairDealCard result={r.a} />
            </div>
            <div className="flex flex-col gap-2">
              <div className="font-display text-[14px] font-semibold text-muted">
                {t('duel.side.b')}
              </div>
              <FairDealCard result={r.b} />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function DealForm({
  side,
  value,
  onChange,
}: {
  side: Side;
  value: FairDealInput;
  onChange: (v: FairDealInput) => void;
}) {
  const { t } = useTranslation();
  const set = (patch: Partial<FairDealInput>) => onChange({ ...value, ...patch });
  const num =
    (patch: (n: number) => Partial<FairDealInput>) => (e: { target: { value: string } }) =>
      set(patch(Math.round(Number(e.target.value) || 0)));
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
      <div className="font-display text-[15px] font-semibold">{t(`duel.side.${side}`)}</div>
      <label className="flex flex-col gap-1.5">
        <span className="text-[12.5px] text-muted">{t('duel.city')}</span>
        <CitySelect value={value.city} onChange={(c) => set({ city: c })} />
      </label>
      <div className="grid grid-cols-3 gap-2">
        <Field label={t('duel.rooms')}>
          <input
            type="number"
            dir="ltr"
            value={value.rooms ?? ''}
            onChange={num((n) => ({ rooms: n }))}
            className="w-full rounded-lg border border-line px-2 py-2 text-[14px]"
          />
        </Field>
        <Field label={t('duel.size')}>
          <input
            type="number"
            dir="ltr"
            value={value.size_sqm}
            onChange={num((n) => ({ size_sqm: n }))}
            className="w-full rounded-lg border border-line px-2 py-2 text-[14px]"
          />
        </Field>
        <Field label={t('duel.asking')}>
          <input
            type="number"
            dir="ltr"
            value={value.askingPrice}
            onChange={num((n) => ({ askingPrice: n }))}
            className="w-full rounded-lg border border-line px-2 py-2 text-[14px]"
          />
        </Field>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11.5px] text-muted">{label}</span>
      {children}
    </div>
  );
}
