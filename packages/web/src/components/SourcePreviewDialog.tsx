import * as Dialog from '@radix-ui/react-dialog';
import { useTranslation } from 'react-i18next';
import { SourcePreview, type SourcePreviewData } from './SourcePreview';

interface SourcePreviewDialogProps {
  sourceId: string | null;
  sourceLabel: string | null;
  onClose: () => void;
  fetchPreview: (id: string, offset: number, search: string) => Promise<SourcePreviewData>;
}

/** Modal wrapper for the source data preview (Radix Dialog, RTL-aware). */
export function SourcePreviewDialog({
  sourceId,
  sourceLabel,
  onClose,
  fetchPreview,
}: SourcePreviewDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog.Root open={sourceId !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/40" />
        <Dialog.Content
          dir="rtl"
          className="fixed inset-x-4 top-[6vh] z-50 mx-auto flex max-h-[86vh] max-w-4xl flex-col gap-3 rounded-xl border border-line bg-surface p-5 shadow-2xl focus:outline-none"
        >
          <div className="flex items-center gap-3">
            <Dialog.Title className="font-display text-[16px] font-semibold">
              {sourceLabel ?? ''}
            </Dialog.Title>
            <Dialog.Close
              className="ms-auto rounded-md border border-line px-2.5 py-1 text-[13px] font-medium text-muted hover:text-ink"
              aria-label={t('common.close')}
            >
              ✕
            </Dialog.Close>
          </div>
          <div className="flex min-h-0 grow flex-col">
            {sourceId ? <SourcePreview sourceId={sourceId} fetchPreview={fetchPreview} /> : null}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
