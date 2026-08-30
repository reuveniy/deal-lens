import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { api } from '../../api/client';
import { StatRow, fmtPriceShort } from '../../components/StatRow';

export function OnePagerPage() {
  const { t } = useTranslation();
  const { city = '' } = useParams();
  const q = useQuery({ queryKey: ['onepager', city], queryFn: () => api.onePager(city) });

  if (q.isLoading) return <Centered>{t('common.loading')}</Centered>;
  if (q.isError || !q.data) return <Centered>{t('common.error')}</Centered>;
  const o = q.data;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5 px-6 py-8">
      <h1 className="font-display text-3xl font-bold">{t('onepager.title', { city: o.city })}</h1>

      <StatRow
        stats={[
          { label: t('onepager.totalDeals'), value: o.totalDeals.toLocaleString('he-IL') },
          { label: t('onepager.medianPrice'), value: fmtPriceShort(o.medianPrice) },
          {
            label: t('onepager.medianPpsqm'),
            value: o.medianPpsqm ? `${o.medianPpsqm.toLocaleString('he-IL')} ₪` : '—',
          },
        ]}
      />

      <section className="flex flex-col gap-2">
        <h2 className="font-display text-lg font-semibold">{t('onepager.byRooms')}</h2>
        <div className="overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b border-line-soft text-[11.5px] font-medium text-faint">
                <th className="px-3 py-2 text-start">{t('onepager.rooms')}</th>
                <th className="px-3 py-2 text-start">{t('onepager.deals')}</th>
                <th className="px-3 py-2 text-start">{t('onepager.medianPrice')}</th>
              </tr>
            </thead>
            <tbody>
              {o.byRooms.map((r) => (
                <tr key={r.rooms} className="border-b border-line-soft last:border-b-0">
                  <td className="px-3 py-2">{r.rooms.toLocaleString('he-IL')}</td>
                  <td className="px-3 py-2">{r.deals.toLocaleString('he-IL')}</td>
                  <td className="px-3 py-2 font-medium">{fmtPriceShort(r.medianPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {o.neighborhoods.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className="font-display text-lg font-semibold">{t('onepager.neighborhoods')}</h2>
          <div className="overflow-x-auto rounded-xl border border-line bg-surface">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-line-soft text-[11.5px] font-medium text-faint">
                  <th className="px-3 py-2 text-start">{t('onepager.neighborhood')}</th>
                  <th className="px-3 py-2 text-start">{t('onepager.deals')}</th>
                  <th className="px-3 py-2 text-start">{t('onepager.medianPrice')}</th>
                  <th className="px-3 py-2 text-start">{t('onepager.ppsqm')}</th>
                </tr>
              </thead>
              <tbody>
                {o.neighborhoods.map((n) => (
                  <tr
                    key={`${n.city}-${n.neighborhood}`}
                    className="border-b border-line-soft last:border-b-0"
                  >
                    <td className="px-3 py-2">{n.neighborhood}</td>
                    <td className="px-3 py-2">{n.deals.toLocaleString('he-IL')}</td>
                    <td className="px-3 py-2 font-medium">{fmtPriceShort(n.medianPrice)}</td>
                    <td className="px-3 py-2">
                      {n.medianPpsqm ? n.medianPpsqm.toLocaleString('he-IL') : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <div className="text-[12px] text-faint">{t('onepager.generated')}</div>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-[50vh] items-center justify-center">{children}</div>;
}
