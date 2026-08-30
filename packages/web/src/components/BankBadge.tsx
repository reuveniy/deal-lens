import type { Bank } from '@deallens/shared';
import { useTranslation } from 'react-i18next';
import { BankLogo } from './BankLogo';

/**
 * A lender's selectable badge: a brand emblem (BankLogo) plus the bank name.
 * The emblem leads (start side), so it sits left in LTR and right in RTL.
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
      <BankLogo bank={bank} />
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
