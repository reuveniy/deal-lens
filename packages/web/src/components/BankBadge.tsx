import type { Bank } from '@deallens/shared';
import { useTranslation } from 'react-i18next';

/**
 * Brand-colored wordmark badge as a placeholder for a bank logo. Real logos are
 * trademarked and need licensed assets — this is deliberately a stand-in.
 */
export function BankBadge({
  bank,
  selected,
  onToggle,
}: {
  bank: Bank;
  selected?: boolean;
  onToggle?: (id: string) => void;
}) {
  const { i18n } = useTranslation();
  const name = i18n.language === 'en' ? bank.nameEn : bank.nameHe;
  const interactive = onToggle !== undefined;
  return (
    <button
      type="button"
      onClick={() => onToggle?.(bank.id)}
      disabled={!interactive}
      className={`flex items-center gap-2.5 rounded-xl border p-3 text-start transition ${
        selected ? 'border-primary bg-primary-tint' : 'border-line bg-surface'
      } ${interactive ? 'cursor-pointer hover:border-primary-soft' : 'cursor-default'}`}
    >
      <span
        className="flex h-9 min-w-9 items-center justify-center rounded-md px-2 font-display text-[12px] font-bold text-white"
        style={{ background: bank.brandColor }}
      >
        {bank.short}
      </span>
      <span className="text-[14px] font-medium">{name}</span>
      {interactive ? (
        <span
          className={`ms-auto flex h-5 w-5 items-center justify-center rounded-md border ${
            selected ? 'border-primary bg-primary text-white' : 'border-line'
          }`}
        >
          {selected ? '✓' : ''}
        </span>
      ) : null}
    </button>
  );
}
