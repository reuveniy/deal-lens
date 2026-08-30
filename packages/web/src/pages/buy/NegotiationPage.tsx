import type { FairDealInput } from '@deallens/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import { CitySelect } from '../../components/CitySelect';
import { DealsTable } from '../../components/DealsTable';
import { FairDealCard } from '../../components/FairDealCard';
import { MarkdownLite } from '../../components/MarkdownLite';

export function NegotiationPage() {
  const { t } = useTranslation();
  const [city, setCity] = useState('תל אביב-יפו');
  const [rooms, setRooms] = useState('3');
  const [size, setSize] = useState('72');
  const [asking, setAsking] = useState('3600000');
  const gen = useMutation({ mutationFn: (input: FairDealInput) => api.negotiation(input) });

  const submit = () =>
    gen.mutate({
      city,
      rooms: rooms ? Number(rooms) : undefined,
      size_sqm: Math.round(Number(size) || 0),
      askingPrice: Math.round(Number(asking) || 0),
    });

  const r = gen.data;
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 px-6 py-8">
      <div>
        <h1 className="font-display text-3xl font-bold">{t('negotiation.title')}</h1>
        <p className="mt-1 text-muted">{t('negotiation.subtitle')}</p>
      </div>
      <div className="grid gap-3 rounded-2xl border border-line bg-surface p-4 md:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">{t('fairdeal.city')}</span>
          <CitySelect value={city} onChange={setCity} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">{t('fairdeal.rooms')}</span>
          <input
            type="number"
            dir="ltr"
            value={rooms}
            onChange={(e) => setRooms(e.target.value)}
            className="ninp"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">{t('fairdeal.size')}</span>
          <input
            type="number"
            dir="ltr"
            value={size}
            onChange={(e) => setSize(e.target.value)}
            className="ninp"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">{t('fairdeal.asking')}</span>
          <input
            type="number"
            dir="ltr"
            value={asking}
            onChange={(e) => setAsking(e.target.value)}
            className="ninp"
          />
        </label>
        <div className="md:col-span-2">
          <button
            type="button"
            onClick={submit}
            disabled={gen.isPending}
            className="rounded-xl bg-primary px-6 py-3 font-semibold text-white disabled:opacity-50"
          >
            {t('negotiation.generate')}
          </button>
        </div>
      </div>

      {r ? (
        <div className="flex flex-col gap-4">
          <FairDealCard result={r.fairDeal} />
          {r.mode === 'insufficient' ? (
            <div className="rounded-xl border border-line bg-surface p-4 text-[14px] text-muted">
              {t('negotiation.insufficient')}
            </div>
          ) : r.brief ? (
            <div className="rounded-xl border border-primary-soft bg-surface p-4">
              <div className="mb-2 font-display text-[16px] font-semibold">
                {t('negotiation.briefTitle')}
              </div>
              <MarkdownLite text={r.brief} />
              <div className="mt-2 text-[12px] text-faint">{t('negotiation.cited')}</div>
            </div>
          ) : (
            <div className="rounded-xl border border-line bg-surface p-4 text-[14px] text-muted">
              {t('negotiation.noBrief')}
            </div>
          )}
          <DealsTable deals={r.fairDeal.compSample} total={r.fairDeal.comps} />
        </div>
      ) : null}
      <style>
        {
          '.ninp{width:100%;border:1px solid var(--color-line);border-radius:8px;padding:8px 12px;font-size:15px}'
        }
      </style>
    </div>
  );
}
