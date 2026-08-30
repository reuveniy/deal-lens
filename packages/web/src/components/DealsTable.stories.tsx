import type { Meta, StoryObj } from '@storybook/react';
import { sampleDeals } from '../stories/fixtures';
import { DealsTable } from './DealsTable';

const meta: Meta<typeof DealsTable> = { component: DealsTable, title: 'Buy/DealsTable' };
export default meta;
type Story = StoryObj<typeof DealsTable>;

export const Default: Story = { args: { deals: sampleDeals, total: 164 } };
export const Empty: Story = { args: { deals: [], total: 0 } };
