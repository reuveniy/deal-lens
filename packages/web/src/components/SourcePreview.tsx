import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

export interface SourcePreviewData {
  source: string;
  total: number;
  offset: number;
  limit: number;
  columns: string[];
  rows: { clean: Record<string, unknown>; original: Record<string, unknown> }[];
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

/** True when the field was actually changed by the transformation. */
function wasTransformed(cleanValue: unknown, originalValue: unknown): boolean {
  if (originalValue === undefined) return false;
  const orig = String(originalValue).trim();
  const clean = cleanValue === null || cleanValue === undefined ? '' : String(cleanValue);
  return orig !== clean;
}

/**
 * The cleaned in-memory rows of one source, paginated (100/page). Cells whose
 * value was changed by the in-memory transformation are marked with a dotted
 * underline; hovering such a cell shows the original value of THAT field.
 */
export function SourcePreview({ sourceId, fetchPreview }: SourcePreviewProps) {
  const { t } = useTranslation();
  const [page, setPage] = useState(0);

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
        <span className="text-[11.5px] text-faint">·</span>
        <span className="text-[11.5px] text-faint">{t('admin.preview.hoverHint')}</span>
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
      <div className="min-h-0 grow overflow-auto rounded-lg border border-line-soft">
        <table className="w-full text-[12.5px]">
          <thead className="sticky top-0 z-10 bg-surface">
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
                className="border-b border-line-soft last:border-b-0 hover:bg-primary-tint/30"
              >
                {columns.map((c) => {
                  const transformed = wasTransformed(r.clean[c], r.original[c]);
                  return (
                    <td key={c} className="whitespace-nowrap px-2 py-1">
                      {transformed ? (
                        <span className="group relative inline-block cursor-help border-b border-dotted border-secondary font-medium text-secondary">
                          {cell(r.clean[c])}
                          <span
                            dir="auto"
                            className="pointer-events-none absolute start-0 top-full z-20 mt-1 hidden whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[11px] text-white shadow-lg group-hover:block"
                          >
                            {t('admin.preview.originalPrefix')} {cell(r.original[c])}
                          </span>
                        </span>
                      ) : (
                        cell(r.clean[c])
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
