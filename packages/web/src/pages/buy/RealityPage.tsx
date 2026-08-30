import type { RealityInput } from '@deallens/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import { CitySelect } from '../../components/CitySelect';
import { StatRow } from '../../components/StatRow';

export function RealityPage() {
  const { t } = useTranslation();
  const [budget, setBudget] = useState('2000000');
  const [city, setCity] = useState('');
  const check = useMutation({ mutationFn: (i: RealityInput) => api.reality(i) });
  const r = check.data;
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 px-6 py-8">
      <div>
        <h1 className="font-display text-3xl font-bold">{t('reality.title')}</h1>
        <p className="mt-1 text-muted">{t('reality.subtitle')}</p>
      </div>
      <div className="grid gap-3 rounded-2xl border border-line bg-surface p-4 md:grid-cols-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">{t('reality.budget')}</span>
          <input
            type="number"
            dir="ltr"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            className="rounded-lg border border-line px-3 py-2 text-[15px]"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">{t('reality.city')}</span>
          <CitySelect value={city} onChange={setCity} anyLabel={t('reality.anyCity')} />
        </label>
        <div className="flex items-end">
          <button
            type="button"
            onClick={() =>
              check.mutate({ budget: Math.round(Number(budget) || 0), city: city || undefined })
            }
            disabled={check.isPending}
            className="rounded-xl bg-primary px-6 py-3 font-semibold text-white disabled:opacity-50"
          >
            {t('reality.check')}
          </button>
        </div>
      </div>

      {r ? (
        r.enoughData ? (
          <div className="flex flex-col gap-4">
            <StatRow
              stats={[
                { label: t('reality.affordable'), value: r.affordable.toLocaleString('he-IL') },
                {
                  label: t('reality.medianSize'),
                  value: r.medianSize ? `${r.medianSize.toLocaleString('he-IL')} מ"ר` : '—',
                },
                {
                  label: t('reality.medianPpsqm'),
                  value: r.medianPpsqm ? `${r.medianPpsqm.toLocaleString('he-IL')} ₪` : '—',
                },
              ]}
            />
            <section className="flex flex-col gap-2">
              <h2 className="font-display text-lg font-semibold">{t('reality.byRooms')}</h2>
              <div className="overflow-x-auto rounded-xl border border-line bg-surface">
                <table className="w-full text-[13px]">
                  <thead>
                    <tr className="border-b border-line-soft text-[11.5px] font-medium text-faint">
                      <th className="px-3 py-2 text-start">{t('reality.rooms')}</th>
                      <th className="px-3 py-2 text-start">{t('reality.deals')}</th>
                      <th className="px-3 py-2 text-start">{t('reality.size')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.byRooms.map((b) => (
                      <tr key={b.rooms} className="border-b border-line-soft last:border-b-0">
                        <td className="px-3 py-2">{b.rooms.toLocaleString('he-IL')}</td>
                        <td className="px-3 py-2">{b.deals.toLocaleString('he-IL')}</td>
                        <td className="px-3 py-2">
                          {b.medianSize ? `${b.medianSize.toLocaleString('he-IL')} מ"ר` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        ) : (
          <div className="rounded-xl border border-line bg-surface p-4 text-[14px] text-muted">
            {t('reality.notEnough')}
          </div>
        )
      ) : null}
    </div>
  );
}
