import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

export interface SourcePreviewData {
  source: string;
  total: number;
  offset: number;
  limit: number;
  columns: string[];
  rows: { clean: Record<string, unknown>; raw: unknown }[];
}

interface SourcePreviewProps {
  sourceId: string;
  fetchPreview: (id: string, offset: number) => Promise<SourcePreviewData>;
}

const PAGE_SIZE = 100;

function cell(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? '✓' : '✗';
  if (typeof v === 'number') return v.toLocaleString('he-IL');
  return String(v);
}

/**
 * The cleaned in-memory rows of one source, as a paginated table (100/page);
 * hovering a row reveals the original record exactly as it appears in the raw
 * file, pre-transformation.
 */
export function SourcePreview({ sourceId, fetchPreview }: SourcePreviewProps) {
  const { t } = useTranslation();
  const [page, setPage] = useState(0);
  const [hoverRaw, setHoverRaw] = useState<unknown>(null);

  const preview = useQuery({
    queryKey: ['admin', 'preview', sourceId, page],
    queryFn: () => fetchPreview(sourceId, page * PAGE_SIZE),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  if (preview.isLoading) {
    return <div className="py-3 text-[13px] text-faint">{t('common.loading')}</div>;
  }
  if (preview.isError || !preview.data) {
    return <div className="py-3 text-[13px] text-danger">{t('common.error')}</div>;
  }

  const { columns, rows, total, offset } = preview.data;
  const lastPage = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1);
  return (
    <div className="flex min-h-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-[11.5px] text-faint">
          {t('admin.preview.showing', {
            from: (offset + 1).toLocaleString('he-IL'),
            to: (offset + rows.length).toLocaleString('he-IL'),
            total: total.toLocaleString('he-IL'),
          })}
        </span>
        <div className="ms-auto flex items-center gap-1.5">
          <button
            type="button"
            disabled={page === 0 || preview.isFetching}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="rounded-md border border-line px-2.5 py-1 text-[12px] font-medium disabled:opacity-40"
          >
            {t('admin.preview.prev')}
          </button>
          <span className="text-[12px] text-muted" dir="ltr">
            {page + 1} / {lastPage + 1}
          </span>
          <button
            type="button"
            disabled={page >= lastPage || preview.isFetching}
            onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
            className="rounded-md border border-line px-2.5 py-1 text-[12px] font-medium disabled:opacity-40"
          >
            {t('admin.preview.next')}
          </button>
        </div>
      </div>
      <div className="max-h-[46vh] min-h-0 grow overflow-auto rounded-lg border border-line-soft">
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
          <tbody className={preview.isFetching ? 'opacity-50' : ''}>
            {rows.map((r, i) => (
              <tr
                // biome-ignore lint/suspicious/noArrayIndexKey: static page slice
                key={`${offset}-${i}`}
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
      <div className="min-h-[9rem] shrink-0 rounded-lg border border-secondary-tint bg-secondary-tint/40 p-2.5">
        <div className="mb-1 text-[11px] font-semibold text-secondary">
          {t('admin.preview.rawTitle')}
        </div>
        {hoverRaw !== null ? (
          <pre
            dir="ltr"
            className="max-h-32 overflow-auto whitespace-pre-wrap break-all font-mono text-[11px] leading-relaxed"
          >
            {JSON.stringify(hoverRaw, null, 1)}
          </pre>
        ) : (
          <div className="text-[11.5px] text-faint">{t('admin.preview.hoverHint')}</div>
        )}
      </div>
    </div>
  );
}
