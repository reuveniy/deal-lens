import type { Meta, StoryObj } from '@storybook/react';
import { FlagsTable } from './FlagsTable';

const meta: Meta<typeof FlagsTable> = {
  component: FlagsTable,
  title: 'Admin/FlagsTable',
  args: { onUnflag: () => {} },
};
export default meta;
type Story = StoryObj<typeof FlagsTable>;

export const TwoFlags: Story = {
  args: {
    flags: [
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
    ],
  },
};

export const Empty: Story = {
  args: { flags: [] },
};
