import type { Meta, StoryObj } from '@storybook/react';
import { ByLang } from '../stories/localeData';
import { StatRow } from './StatRow';

const meta: Meta<typeof StatRow> = { component: StatRow, title: 'Buy/StatRow' };
export default meta;
type Story = StoryObj<typeof StatRow>;

const statsHe = [
  { label: 'מחיר חציוני', value: '3.74 מ׳ ₪' },
  { label: '₪ למ"ר חציוני', value: '47,900 ₪' },
  { label: 'עסקאות', value: '162' },
];
const statsEn = [
  { label: 'Median price', value: '3.74M ₪' },
  { label: 'Median ₪/sqm', value: '47,900 ₪' },
  { label: 'Deals', value: '162' },
];

// RTL pane -> Hebrew labels, LTR pane -> English labels.
export const Default: Story = {
  render: () => (
    <ByLang he={statsHe} en={statsEn}>
      {(stats) => <StatRow stats={stats} />}
    </ByLang>
  ),
};
