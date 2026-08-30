import { BANKS } from '@deallens/shared';
import type { Meta, StoryObj } from '@storybook/react';
import { BankBadge } from './BankBadge';

const meta: Meta<typeof BankBadge> = { component: BankBadge, title: 'Auth/BankBadge' };
export default meta;

export const Grid: StoryObj<typeof BankBadge> = {
  render: () => (
    <div className="grid max-w-xl gap-2 sm:grid-cols-2">
      {BANKS.map((b, i) => (
        <BankBadge key={b.id} bank={b} selected={i === 0} onToggle={() => {}} />
      ))}
    </div>
  ),
};
