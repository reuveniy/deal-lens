import type { ScraperFlag } from '@deallens/shared';
import type { Meta, StoryObj } from '@storybook/react';
import { ByLang } from '../stories/localeData';
import { FlagsTable } from './FlagsTable';

const meta: Meta<typeof FlagsTable> = {
  component: FlagsTable,
  title: 'Admin/FlagsTable',
  args: { onUnflag: () => {} },
};
export default meta;
type Story = StoryObj<typeof FlagsTable>;

// The enumeration-pattern label is data (server-classified); RTL -> Hebrew, LTR -> English.
const flagsHe: ScraperFlag[] = [
  {
    clientId: 'ip:185.220.101.4 ua:7f3a2c1e',
    requestsLastHour: 3214,
    pattern: 'הליכה סדרתית',
    flaggedAt: '2026-08-29T13:00:00Z',
    poisonedResponses: 2891,
  },
  {
    clientId: 'ip:45.133.9.11 ua:c21b99aa',
    requestsLastHour: 1187,
    pattern: 'נפח חריג',
    flaggedAt: '2026-08-29T09:00:00Z',
    poisonedResponses: 1002,
  },
];
const flagsEn: ScraperFlag[] = flagsHe.map((f, i) => ({
  ...f,
  pattern: i === 0 ? 'sequential walking' : 'abnormal volume',
}));

export const TwoFlags: Story = {
  render: (args) => (
    <ByLang he={flagsHe} en={flagsEn}>
      {(flags) => <FlagsTable {...args} flags={flags} />}
    </ByLang>
  ),
};

export const Empty: Story = {
  args: { flags: [] },
};
