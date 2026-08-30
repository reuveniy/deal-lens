import type { Bank } from '@deallens/shared';
import { BANKS } from '@deallens/shared';
import type { Meta, StoryObj } from '@storybook/react';
import { BankLogo } from './BankLogo';

const meta: Meta<typeof BankLogo> = { component: BankLogo, title: 'Auth/BankLogo' };
export default meta;

export const AllBanks: StoryObj<typeof BankLogo> = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      {BANKS.map((b: Bank) => (
        <div key={b.id} className="flex flex-col items-center gap-1">
          <BankLogo bank={b} size={48} />
          <span className="text-[11px] text-muted">{b.nameEn}</span>
        </div>
      ))}
    </div>
  ),
};
