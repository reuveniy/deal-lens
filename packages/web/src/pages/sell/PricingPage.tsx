import type { PricingInput } from '@deallens/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import { CitySelect } from '../../components/CitySelect';
import { DealsTable } from '../../components/DealsTable';
import { MarkdownLite } from '../../components/MarkdownLite';
import { PricingCard } from '../../components/PricingCard';

// Hebrew condition values the AVM ranks (data is Hebrew at the source); labels
// are localized. Empty = unspecified (neutral in the hedonic model).
const CONDITIONS = ['דורש שיפוץ', 'שמור', 'במצב טוב', 'משופץ', 'חדש מקבלן'] as const;
const AMENITIES = ['has_elevator', 'has_parking', 'has_balcony', 'has_safe_room'] as const;

export function PricingPage() {
  const { t } = useTranslation();
  const [city, setCity] = useState('תל אביב-יפו');
  const [neighborhood, setNeighborhood] = useState('');
  const [rooms, setRooms] = useState('3');
  const [size, setSize] = useState('72');
  const [condition, setCondition] = useState('');
  const [yearBuilt, setYearBuilt] = useState('');
  const [floor, setFloor] = useState('');
  const [amenities, setAmenities] = useState<Record<string, boolean>>({});

  const price = useMutation({ mutationFn: (input: PricingInput) => api.pricing(input) });

  const submit = () => {
    const input: PricingInput = {
      city,
      size_sqm: Math.round(Number(size) || 0),
      ...(neighborhood ? { neighborhood } : {}),
      ...(rooms ? { rooms: Number(rooms) } : {}),
      ...(condition ? { condition } : {}),
      ...(yearBuilt ? { year_built: Math.round(Number(yearBuilt)) } : {}),
      ...(floor ? { floor: Math.round(Number(floor)) } : {}),
      ...Object.fromEntries(AMENITIES.filter((a) => amenities[a]).map((a) => [a, true])),
    };
    price.mutate(input);
  };

  const r = price.data;
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 px-6 py-8">
      <div>
        <h1 className="font-display text-3xl font-bold">{t('sell.pricing.title')}</h1>
        <p className="mt-1 text-muted">{t('sell.pricing.subtitle')}</p>
      </div>

      <div className="grid gap-3 rounded-2xl border border-line bg-surface p-4 md:grid-cols-2">
        <Field label={t('sell.pricing.city')}>
          <CitySelect value={city} onChange={setCity} className="input" />
        </Field>
        <Field label={t('sell.pricing.neighborhood')}>
          <input
            value={neighborhood}
            onChange={(e) => setNeighborhood(e.target.value)}
            className="input"
          />
        </Field>
        <Field label={t('sell.pricing.rooms')}>
          <input
            type="number"
            dir="ltr"
            value={rooms}
            onChange={(e) => setRooms(e.target.value)}
            className="input"
          />
        </Field>
        <Field label={t('sell.pricing.size')}>
          <input
            type="number"
            dir="ltr"
            value={size}
            onChange={(e) => setSize(e.target.value)}
            className="input"
          />
        </Field>
        <Field label={t('sell.pricing.condition')}>
          <select
            value={condition}
            onChange={(e) => setCondition(e.target.value)}
            className="input"
          >
            <option value="">{t('sell.pricing.anyCondition')}</option>
            {CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {t(`sell.pricing.conditions.${c}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('sell.pricing.yearBuilt')}>
          <input
            type="number"
            dir="ltr"
            value={yearBuilt}
            onChange={(e) => setYearBuilt(e.target.value)}
            className="input"
          />
        </Field>
        <Field label={t('sell.pricing.floor')}>
          <input
            type="number"
            dir="ltr"
            value={floor}
            onChange={(e) => setFloor(e.target.value)}
            className="input"
          />
        </Field>
        <Field label={t('sell.pricing.amenities')}>
          <div className="flex flex-wrap gap-2">
            {AMENITIES.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setAmenities((prev) => ({ ...prev, [a]: !prev[a] }))}
                className={`rounded-full border px-3 py-1.5 text-[13px] ${
                  amenities[a]
                    ? 'border-primary bg-primary-tint font-semibold text-primary-strong'
                    : 'border-line text-muted'
                }`}
              >
                {t(`sell.pricing.amenity.${a}`)}
              </button>
            ))}
          </div>
        </Field>
        <div className="md:col-span-2">
          <button
            type="button"
            onClick={submit}
            disabled={price.isPending}
            className="rounded-xl bg-primary px-6 py-3 font-semibold text-white disabled:opacity-50"
          >
            {price.isPending ? t('sell.pricing.estimating') : t('sell.pricing.estimateButton')}
          </button>
        </div>
      </div>

      {price.isError ? (
        <div className="rounded-lg border border-danger-line bg-danger-tint px-4 py-3 text-[14px] text-danger">
          {t('common.error')}
        </div>
      ) : null}

      {r ? (
        <div className="flex flex-col gap-4">
          <PricingCard result={r} />
          {r.enoughData && r.memo ? (
            <div className="rounded-xl border border-primary-soft bg-surface p-4">
              <div className="mb-2 font-display text-[16px] font-semibold">
                {t('sell.pricing.memoTitle')}
              </div>
              <MarkdownLite text={r.memo} />
              <div className="mt-2 text-[12px] text-faint">{t('sell.pricing.cited')}</div>
            </div>
          ) : r.enoughData ? (
            <div className="rounded-xl border border-line bg-surface p-4 text-[14px] text-muted">
              {t('sell.pricing.noMemo')}
            </div>
          ) : null}
          <DealsTable deals={r.compSample} total={r.comps} />
        </div>
      ) : null}

      <div className="text-[12px] text-faint">{t('sell.pricing.note')}</div>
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
