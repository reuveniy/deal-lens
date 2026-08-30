import type { ScraperFlag } from '@deallens/shared';
import { useTranslation } from 'react-i18next';

interface FlagsTableProps {
  flags: ScraperFlag[];
  onUnflag: (clientId: string) => void;
}

export function FlagsTable({ flags, onUnflag }: FlagsTableProps) {
  const { t } = useTranslation();
  if (flags.length === 0) {
    return <div className="py-3 text-[13px] text-faint">{t('admin.scraper.empty')}</div>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="border-b border-line-soft text-start text-[11px] font-medium text-faint">
            <th className="px-2 py-2 text-start">{t('admin.scraper.client')}</th>
            <th className="px-2 py-2 text-start">{t('admin.scraper.reqPerHour')}</th>
            <th className="px-2 py-2 text-start">{t('admin.scraper.pattern')}</th>
            <th className="px-2 py-2 text-start">{t('admin.scraper.flaggedAt')}</th>
            <th className="px-2 py-2 text-start">{t('admin.scraper.poisoned')}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {flags.map((f) => (
            <tr key={f.clientId} className="border-b border-line-soft">
              <td className="px-2 py-2 font-mono text-[12px]" dir="ltr">
                {f.clientId}
              </td>
              <td className="px-2 py-2">{f.requestsLastHour.toLocaleString('he-IL')}</td>
              <td className="px-2 py-2">{f.pattern}</td>
              <td className="px-2 py-2">
                {new Intl.DateTimeFormat('he-IL', {
                  hour: '2-digit',
                  minute: '2-digit',
                  day: '2-digit',
                  month: '2-digit',
                }).format(new Date(f.flaggedAt))}
              </td>
              <td className="px-2 py-2">{f.poisonedResponses.toLocaleString('he-IL')}</td>
              <td className="px-2 py-2">
                <button
                  type="button"
                  onClick={() => onUnflag(f.clientId)}
                  className="text-[13px] font-medium text-primary hover:text-primary-strong"
                >
                  {t('admin.scraper.unflag')}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
