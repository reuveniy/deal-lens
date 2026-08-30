import type { AnomalyClassification, DataQualityItem, SourceInfo } from '@deallens/shared';
import { useTranslation } from 'react-i18next';

// Anomaly-explainer badge tone per classification (#5): error = danger,
// plausible_edge_case = neutral/muted, needs_human = warning (premium amber).
const CLASS_BADGE: Record<AnomalyClassification, string> = {
  error: 'bg-danger-tint text-danger',
  plausible_edge_case: 'bg-line-soft text-muted',
  needs_human: 'bg-premium-tint text-premium',
};

interface SourceRowProps {
  source: SourceInfo;
  busy: boolean;
  open?: boolean;
  quality?: DataQualityItem[];
  onUpdate: (id: string) => void;
  onToggle?: (id: string) => void;
}

export function SourceRow({
  source,
  busy,
  open = false,
  quality = [],
  onUpdate,
  onToggle,
}: SourceRowProps) {
  const { t } = useTranslation();
  const fetched = source.fetchedAt
    ? new Intl.DateTimeFormat('he-IL', { day: '2-digit', month: '2-digit' }).format(
        new Date(source.fetchedAt),
      )
    : '—';
  return (
    <div
      className={`flex flex-col gap-2 rounded-lg border px-3 py-2.5 ${
        open ? 'border-primary bg-primary-tint/30' : 'border-line-soft'
      }`}
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => onToggle?.(source.id)}
          className="group flex grow items-center gap-2 text-start"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
            className={`shrink-0 text-faint transition-transform group-hover:text-primary ${open ? '-rotate-90' : ''} rtl:rotate-180 ${open ? 'rtl:rotate-90' : ''}`}
          >
            <path d="m9 6 6 6-6 6" />
          </svg>
          <span>
            <span className="block text-[13px] font-semibold group-hover:text-primary-strong">
              {t(`admin.sources.labels.${source.id}`, source.label)}
            </span>
            <span className="block text-[11px] text-faint">
              {source.rows.toLocaleString('he-IL')} {t('admin.sources.rows')} · {source.files}{' '}
              {t('admin.sources.files')} · {fetched}
            </span>
          </span>
        </button>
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
      {quality.length > 0 ? (
        <div className="flex flex-col gap-2 border-t border-line-soft pt-2">
          <span className="text-[11px] text-faint">{t('admin.quality.title')}:</span>
          {quality.map((q) => (
            <div key={q.id} className="flex flex-col gap-1 rounded-md bg-ground px-2 py-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-danger-tint px-2 py-0.5 text-[11.5px] text-danger">
                  <b>{q.count.toLocaleString('he-IL')}</b>
                  {t(`admin.quality.items.${q.id}`, q.label)}
                </span>
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${CLASS_BADGE[q.classification]}`}
                >
                  {t(`admin.quality.explain.class.${q.classification}`)}
                </span>
              </div>
              <p className="text-[11px] leading-snug text-muted">
                {t(`admin.quality.explain.items.${q.id}`, q.reasoning)}
              </p>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
