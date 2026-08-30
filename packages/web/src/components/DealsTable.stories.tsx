import type { Meta, StoryObj } from '@storybook/react';
import { sampleDeals, sampleDealsEn } from '../stories/fixtures';
import { DealsTable } from './DealsTable';

const meta: Meta<typeof DealsTable> = { component: DealsTable, title: 'Buy/DealsTable' };
export default meta;
type Story = StoryObj<typeof DealsTable>;

export const Hebrew: Story = {
  args: { deals: sampleDeals, total: 164 },
  parameters: { lang: 'he' },
};
export const English: Story = {
  args: { deals: sampleDealsEn, total: 164 },
  parameters: { lang: 'en' },
};
export const Empty: Story = { args: { deals: [], total: 0 } };
