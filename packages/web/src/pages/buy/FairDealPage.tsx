import type { FairDealInput } from '@deallens/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import { CitySelect } from '../../components/CitySelect';
import { DealsTable } from '../../components/DealsTable';
import { FairDealCard } from '../../components/FairDealCard';

export function FairDealPage() {
  const { t } = useTranslation();
  const [city, setCity] = useState('תל אביב-יפו');
  const [rooms, setRooms] = useState('3');
  const [size, setSize] = useState('72');
  const [asking, setAsking] = useState('3600000');

  const check = useMutation({ mutationFn: (input: FairDealInput) => api.fairDeal(input) });

  const submit = () => {
    check.mutate({
      city,
      rooms: rooms ? Number(rooms) : undefined,
      size_sqm: Math.round(Number(size) || 0),
      askingPrice: Math.round(Number(asking) || 0),
    });
  };

  const r = check.data;
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 px-6 py-8">
      <div>
        <h1 className="font-display text-3xl font-bold">{t('fairdeal.title')}</h1>
        <p className="mt-1 text-muted">{t('fairdeal.subtitle')}</p>
      </div>

      <div className="grid gap-3 rounded-2xl border border-line bg-surface p-4 md:grid-cols-2">
        <Field label={t('fairdeal.city')}>
          <CitySelect value={city} onChange={setCity} className="input" />
        </Field>
        <Field label={t('fairdeal.rooms')}>
          <input
            type="number"
            dir="ltr"
            value={rooms}
            onChange={(e) => setRooms(e.target.value)}
            className="input"
          />
        </Field>
        <Field label={t('fairdeal.size')}>
          <input
            type="number"
            dir="ltr"
            value={size}
            onChange={(e) => setSize(e.target.value)}
            className="input"
          />
        </Field>
        <Field label={t('fairdeal.asking')}>
          <input
            type="number"
            dir="ltr"
            value={asking}
            onChange={(e) => setAsking(e.target.value)}
            className="input"
          />
        </Field>
        <div className="md:col-span-2">
          <button
            type="button"
            onClick={submit}
            disabled={check.isPending}
            className="rounded-xl bg-primary px-6 py-3 font-semibold text-white disabled:opacity-50"
          >
            {t('fairdeal.check')}
          </button>
        </div>
      </div>

      {r ? (
        <div className="flex flex-col gap-4">
          <FairDealCard result={r} />
          <DealsTable deals={r.compSample} total={r.comps} />
        </div>
      ) : null}

      <style>
        {
          '.input{width:100%;border:1px solid var(--color-line);border-radius:8px;padding:8px 12px;font-size:15px}'
        }
      </style>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] text-muted">{label}</span>
      {children}
    </label>
  );
}
