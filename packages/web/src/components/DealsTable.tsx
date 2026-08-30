import type { Deal } from '@deallens/shared';
import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NearestSchoolsPanel } from './NearestSchoolsPanel';

interface DealsTableProps {
  deals: Deal[];
  total: number;
}

const fmtPrice = (n: number | null): string =>
  n === null ? '—' : `${n.toLocaleString('he-IL')} ₪`;
const fmtNum = (n: number | null): string => (n === null ? '—' : n.toLocaleString('he-IL'));

export function DealsTable({ deals, total }: DealsTableProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<string | null>(null);
  if (deals.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <div className="text-[12.5px] text-faint">
        {t('buy.table.showing', { shown: deals.length, total: total.toLocaleString('he-IL') })}
      </div>
      <div className="overflow-x-auto rounded-xl border border-line bg-surface">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-line-soft text-[11.5px] font-medium text-faint">
              <th className="px-3 py-2 text-start">{t('buy.table.address')}</th>
              <th className="px-3 py-2 text-start">{t('buy.table.city')}</th>
              <th className="px-3 py-2 text-start">{t('buy.table.rooms')}</th>
              <th className="px-3 py-2 text-start">{t('buy.table.sqm')}</th>
              <th className="px-3 py-2 text-start">{t('buy.table.floor')}</th>
              <th className="px-3 py-2 text-start">{t('buy.table.date')}</th>
              <th className="px-3 py-2 text-start">{t('buy.table.price')}</th>
              <th className="px-3 py-2 text-start">{t('buy.table.ppsqm')}</th>
              <th className="px-3 py-2 text-start" />
            </tr>
          </thead>
          <tbody>
            {deals.map((d) => (
              <Fragment key={d.deal_id}>
                <tr className="border-b border-line-soft last:border-b-0">
                  <td className="px-3 py-2">
                    {d.street ?? '—'}
                    {d.neighborhood ? (
                      <span className="text-faint"> · {d.neighborhood}</span>
                    ) : null}
                  </td>
                  <td className="px-3 py-2">{d.city ?? '—'}</td>
                  <td className="px-3 py-2">{fmtNum(d.rooms)}</td>
                  <td className="px-3 py-2">{fmtNum(d.size_sqm)}</td>
                  <td className="px-3 py-2">{fmtNum(d.floor)}</td>
                  <td className="px-3 py-2 text-start">
                    <span dir="ltr">{d.deal_date ?? '—'}</span>
                  </td>
                  <td className="px-3 py-2 font-medium">{fmtPrice(d.price_nis)}</td>
                  <td className="px-3 py-2">{fmtNum(d.price_per_sqm_calc)}</td>
                  <td className="px-3 py-2 text-end">
                    {d.hasSchools ? (
                      <button
                        type="button"
                        onClick={() => setOpen(open === d.deal_id ? null : d.deal_id)}
                        className="rounded-md border border-line px-2 py-1 text-[11.5px] font-medium text-muted hover:border-primary-soft"
                      >
                        {t('schools.show')}
                      </button>
                    ) : null}
                  </td>
                </tr>
                {open === d.deal_id && d.hasSchools ? (
                  <tr className="border-b border-line-soft bg-line-soft/40">
                    <td colSpan={9} className="px-2 py-2">
                      <NearestSchoolsPanel dealId={d.deal_id} />
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
