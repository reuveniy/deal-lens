import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

export interface SourcePreviewData {
  source: string;
  total: number;
  columns: string[];
  rows: { clean: Record<string, unknown>; raw: unknown }[];
}

interface SourcePreviewProps {
  sourceId: string;
  fetchPreview: (id: string) => Promise<SourcePreviewData>;
}

function cell(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? '✓' : '✗';
  if (typeof v === 'number') return v.toLocaleString('he-IL');
  return String(v);
}

/**
 * The cleaned in-memory rows of one source, as a table; hovering a row reveals
 * the original record exactly as it appears in the raw file, pre-transformation.
 */
export function SourcePreview({ sourceId, fetchPreview }: SourcePreviewProps) {
  const { t } = useTranslation();
  const [hoverRaw, setHoverRaw] = useState<unknown>(null);

  const preview = useQuery({
    queryKey: ['admin', 'preview', sourceId],
    queryFn: () => fetchPreview(sourceId),
    staleTime: 30_000,
  });

  if (preview.isLoading) {
    return <div className="py-3 text-[13px] text-faint">{t('common.loading')}</div>;
  }
  if (preview.isError || !preview.data) {
    return <div className="py-3 text-[13px] text-danger">{t('common.error')}</div>;
  }

  const { columns, rows, total } = preview.data;
  return (
    <div className="flex flex-col gap-2">
      <div className="text-[11.5px] text-faint">
        {t('admin.preview.showing', { shown: rows.length, total: total.toLocaleString('he-IL') })} ·{' '}
        {t('admin.preview.hoverHint')}
      </div>
      <div className="max-h-72 overflow-auto rounded-lg border border-line-soft">
        <table className="w-full text-[12.5px]">
          <thead className="sticky top-0 bg-surface">
            <tr>
              {columns.map((c) => (
                <th
                  key={c}
                  className="whitespace-nowrap border-b border-line-soft px-2 py-1.5 text-start text-[11px] font-medium text-faint"
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr
                // biome-ignore lint/suspicious/noArrayIndexKey: static preview slice
                key={i}
                onMouseEnter={() => setHoverRaw(r.raw)}
                onMouseLeave={() => setHoverRaw(null)}
                className="border-b border-line-soft last:border-b-0 hover:bg-primary-tint/40"
              >
                {columns.map((c) => (
                  <td key={c} className="whitespace-nowrap px-2 py-1">
                    {cell(r.clean[c])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {hoverRaw !== null ? (
        <div className="rounded-lg border border-secondary-tint bg-secondary-tint/40 p-2.5">
          <div className="mb-1 text-[11px] font-semibold text-secondary">
            {t('admin.preview.rawTitle')}
          </div>
          <pre
            dir="ltr"
            className="max-h-40 overflow-auto whitespace-pre-wrap break-all font-mono text-[11px] leading-relaxed"
          >
            {JSON.stringify(hoverRaw, null, 1)}
          </pre>
        </div>
      ) : null}
    </div>
  );
}
