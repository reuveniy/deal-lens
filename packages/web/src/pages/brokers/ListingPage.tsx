import type { ListingInput } from '@deallens/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import { CitySelect } from '../../components/CitySelect';
import { MarkdownLite } from '../../components/MarkdownLite';

// Hebrew condition values (data is Hebrew at the source); labels are localized.
// Empty = unspecified — the generator then omits any condition claim.
const CONDITIONS = ['דורש שיפוץ', 'שמור', 'במצב טוב', 'משופץ', 'חדש מקבלן'] as const;
const AMENITIES = ['has_elevator', 'has_parking', 'has_balcony', 'has_safe_room'] as const;

export function ListingPage() {
  const { t } = useTranslation();
  const [city, setCity] = useState('תל אביב-יפו');
  const [neighborhood, setNeighborhood] = useState('');
  const [rooms, setRooms] = useState('4');
  const [size, setSize] = useState('95');
  const [floor, setFloor] = useState('');
  const [totalFloors, setTotalFloors] = useState('');
  const [yearBuilt, setYearBuilt] = useState('');
  const [condition, setCondition] = useState('');
  const [askingPrice, setAskingPrice] = useState('');
  const [amenities, setAmenities] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);

  const gen = useMutation({ mutationFn: (input: ListingInput) => api.listing(input) });

  const submit = () => {
    const input: ListingInput = {
      ...(city ? { city } : {}),
      ...(neighborhood ? { neighborhood } : {}),
      ...(rooms ? { rooms: Number(rooms) } : {}),
      ...(size ? { size_sqm: Math.round(Number(size)) } : {}),
      ...(floor ? { floor: Math.round(Number(floor)) } : {}),
      ...(totalFloors ? { total_floors: Math.round(Number(totalFloors)) } : {}),
      ...(yearBuilt ? { year_built: Math.round(Number(yearBuilt)) } : {}),
      ...(condition ? { condition } : {}),
      ...(askingPrice ? { askingPrice: Math.round(Number(askingPrice)) } : {}),
      ...Object.fromEntries(AMENITIES.filter((a) => amenities[a]).map((a) => [a, true])),
    };
    setCopied(false);
    gen.mutate(input);
  };

  const copy = () => {
    const text = gen.data?.text;
    if (!text) return;
    void navigator.clipboard?.writeText(text).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      },
      () => {
        /* clipboard blocked — button stays in its default state */
      },
    );
  };

  const r = gen.data;
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 px-6 py-8">
      <div>
        <h1 className="font-display text-3xl font-bold">{t('brokers.listing.title')}</h1>
        <p className="mt-1 text-muted">{t('brokers.listing.subtitle')}</p>
      </div>

      <div className="grid gap-3 rounded-2xl border border-line bg-surface p-4 md:grid-cols-2">
        <Field label={t('brokers.listing.city')}>
          <CitySelect value={city} onChange={setCity} className="input" />
        </Field>
        <Field label={t('brokers.listing.neighborhood')}>
          <input
            value={neighborhood}
            onChange={(e) => setNeighborhood(e.target.value)}
            className="input"
          />
        </Field>
        <Field label={t('brokers.listing.rooms')}>
          <input
            type="number"
            dir="ltr"
            value={rooms}
            onChange={(e) => setRooms(e.target.value)}
            className="input"
          />
        </Field>
        <Field label={t('brokers.listing.size')}>
          <input
            type="number"
            dir="ltr"
            value={size}
            onChange={(e) => setSize(e.target.value)}
            className="input"
          />
        </Field>
        <Field label={t('brokers.listing.floor')}>
          <input
            type="number"
            dir="ltr"
            value={floor}
            onChange={(e) => setFloor(e.target.value)}
            className="input"
          />
        </Field>
        <Field label={t('brokers.listing.totalFloors')}>
          <input
            type="number"
            dir="ltr"
            value={totalFloors}
            onChange={(e) => setTotalFloors(e.target.value)}
            className="input"
          />
        </Field>
        <Field label={t('brokers.listing.yearBuilt')}>
          <input
            type="number"
            dir="ltr"
            value={yearBuilt}
            onChange={(e) => setYearBuilt(e.target.value)}
            className="input"
          />
        </Field>
        <Field label={t('brokers.listing.askingPrice')}>
          <input
            type="number"
            dir="ltr"
            value={askingPrice}
            onChange={(e) => setAskingPrice(e.target.value)}
            className="input"
          />
        </Field>
        <Field label={t('brokers.listing.condition')}>
          <select
            value={condition}
            onChange={(e) => setCondition(e.target.value)}
            className="input"
          >
            <option value="">{t('brokers.listing.anyCondition')}</option>
            {CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {t(`brokers.listing.conditions.${c}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('brokers.listing.amenities')}>
          <div className="flex flex-wrap gap-2">
            {AMENITIES.map((a) => (
              <button
                key={a}
                type="button"
                aria-pressed={!!amenities[a]}
                onClick={() => setAmenities((prev) => ({ ...prev, [a]: !prev[a] }))}
                className={`rounded-full border px-3 py-1.5 text-[13px] ${
                  amenities[a]
                    ? 'border-primary bg-primary-tint font-semibold text-primary-strong'
                    : 'border-line text-muted'
                }`}
              >
                {t(`brokers.listing.amenity.${a}`)}
              </button>
            ))}
          </div>
        </Field>
        <div className="md:col-span-2">
          <button
            type="button"
            onClick={submit}
            disabled={gen.isPending}
            className="rounded-xl bg-primary px-6 py-3 font-semibold text-white disabled:opacity-50"
          >
            {gen.isPending ? t('brokers.listing.generating') : t('brokers.listing.generate')}
          </button>
        </div>
      </div>

      {gen.isError ? (
        <div className="rounded-lg border border-danger-line bg-danger-tint px-4 py-3 text-[14px] text-danger">
          {t('common.error')}
        </div>
      ) : null}

      {r ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-primary-soft bg-surface p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-display text-2xl font-bold leading-snug">{r.headline}</h2>
            <button
              type="button"
              onClick={copy}
              className="shrink-0 rounded-lg border border-line px-3 py-1.5 text-[13px] font-medium text-muted hover:bg-line-soft hover:text-ink"
            >
              {copied ? t('brokers.listing.copied') : t('brokers.listing.copy')}
            </button>
          </div>

          {r.body.length > 0 ? (
            <p className="text-[15px] leading-relaxed">{r.body.join(' ')}</p>
          ) : null}

          {r.features.length > 0 ? (
            <div>
              <div className="mb-1 text-[13px] font-semibold text-muted">
                {t('brokers.listing.featuresTitle')}
              </div>
              <MarkdownLite text={r.features.map((f) => `• ${f}`).join('\n')} />
            </div>
          ) : null}

          {r.priceLine ? <div className="text-[15px] font-semibold">{r.priceLine}</div> : null}
          {r.areaContext ? <div className="text-[12.5px] text-faint">{r.areaContext}</div> : null}

          <div className="border-t border-line-soft pt-2 text-[12px] text-faint">
            {t('brokers.listing.grounded')}
          </div>
        </div>
      ) : null}

      <style>{`.input{width:100%;border:1px solid var(--color-line);border-radius:8px;padding:8px 12px;font-size:15px}`}</style>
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
