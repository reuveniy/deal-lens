import type { SourceInfo } from '@deallens/shared';
import { useTranslation } from 'react-i18next';

interface SourceRowProps {
  source: SourceInfo;
  busy: boolean;
  onUpdate: (id: string) => void;
}

export function SourceRow({ source, busy, onUpdate }: SourceRowProps) {
  const { t } = useTranslation();
  const fetched = source.fetchedAt
    ? new Intl.DateTimeFormat('he-IL', { day: '2-digit', month: '2-digit' }).format(
        new Date(source.fetchedAt),
      )
    : '—';
  return (
    <div className="flex items-center gap-3 rounded-lg border border-line-soft px-3 py-2.5">
      <div className="grow">
        <div className="text-[13px] font-semibold">{source.label}</div>
        <div className="text-[11px] text-faint">
          {source.rows.toLocaleString('he-IL')} {t('admin.sources.rows')} · {source.files}{' '}
          {t('admin.sources.files')} · {fetched}
        </div>
      </div>
      {source.updatable ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => onUpdate(source.id)}
          className="rounded-md bg-primary-tint px-3 py-1.5 text-[13px] font-semibold text-primary-strong disabled:opacity-50"
        >
          {busy ? t('admin.sources.running') : t('admin.sources.update')}
        </button>
      ) : (
        <span className="text-[11.5px] text-faint">{t('admin.sources.fixed')}</span>
      )}
    </div>
  );
}
