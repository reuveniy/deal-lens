import type { Meta, StoryObj } from '@storybook/react';
import { StatRow } from './StatRow';

const meta: Meta<typeof StatRow> = { component: StatRow, title: 'Buy/StatRow' };
export default meta;
type Story = StoryObj<typeof StatRow>;

export const Default: Story = {
  args: {
    stats: [
      { label: 'מחיר חציוני', value: '3.74 מ׳ ₪' },
      { label: '₪ למ"ר חציוני', value: '47,900 ₪' },
      { label: 'עסקאות', value: '162' },
    ],
  },
};
