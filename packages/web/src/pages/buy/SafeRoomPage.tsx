import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';

export function SafeRoomPage() {
  const { t } = useTranslation();
  const [city, setCity] = useState('');
  const eligible = useQuery({
    queryKey: ['safe-room-cities'],
    queryFn: api.safeRoomCities,
    staleTime: 5 * 60_000,
  });
  const q = useQuery({
    queryKey: ['safe-room', city],
    queryFn: () => api.safeRoomPremium(city || undefined),
  });
  const r = q.data;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 px-6 py-8">
      <div>
        <h1 className="font-display text-3xl font-bold">{t('saferoom.title')}</h1>
        <p className="mt-1 text-muted">{t('saferoom.subtitle')}</p>
      </div>

      <label className="flex max-w-xs flex-col gap-1.5">
        <span className="text-[13px] text-muted">{t('saferoom.city')}</span>
        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="w-full rounded-lg border border-line px-3 py-2 text-[15px]"
        >
          <option value="">{t('saferoom.anyCity')}</option>
          {(eligible.data?.cities ?? []).map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </label>

      {r ? (
        r.enoughData ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3 rounded-xl border border-primary-soft bg-primary-tint p-5">
              <div className="text-[13px] text-primary-strong">{t('saferoom.premium')}</div>
              <div className="font-display text-4xl font-bold text-primary-strong" dir="ltr">
                {r.premiumPct !== null && r.premiumPct > 0 ? '+' : ''}
                {r.premiumPct}%
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <Card
                title={t('saferoom.withSafe')}
                ppsqm={r.medianPpsqmWith}
                count={r.withCount}
                t={t}
              />
              <Card
                title={t('saferoom.withoutSafe')}
                ppsqm={r.medianPpsqmWithout}
                count={r.withoutCount}
                t={t}
              />
            </div>
            <div className="text-[12px] text-faint">{t('saferoom.note')}</div>
          </div>
        ) : (
          <div className="rounded-xl border border-line bg-surface p-4 text-[14px] text-muted">
            {t('saferoom.notEnough')}
          </div>
        )
      ) : null}
    </div>
  );
}

function Card({
  title,
  ppsqm,
  count,
  t,
}: {
  title: string;
  ppsqm: number | null;
  count: number;
  t: (k: string, o?: Record<string, unknown>) => string;
}) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <div className="text-[13px] text-muted">{title}</div>
      <div className="mt-1 font-display text-2xl font-bold">
        {ppsqm !== null ? `${ppsqm.toLocaleString('he-IL')} ₪` : '—'}
      </div>
      <div className="text-[12px] text-faint">
        {t('saferoom.ppsqm')} · {t('saferoom.deals', { count })}
      </div>
    </div>
  );
}
