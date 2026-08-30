import type { Meta, StoryObj } from '@storybook/react';
import { SourceRow } from './SourceRow';

const meta: Meta<typeof SourceRow> = {
  component: SourceRow,
  title: 'Admin/SourceRow',
  args: { onUpdate: () => {} },
};
export default meta;
type Story = StoryObj<typeof SourceRow>;

export const Deals: Story = {
  args: {
    source: {
      id: 'deals',
      label: 'עסקאות (nadlan.gov.il)',
      rows: 2987,
      files: 4,
      fetchedAt: '2026-08-29T15:00:00Z',
      updatable: true,
    },
    busy: false,
  },
};

export const Updating: Story = {
  args: {
    source: {
      id: 'settlements',
      label: 'יישובים (data.gov.il)',
      rows: 1310,
      files: 1,
      fetchedAt: '2026-08-29T15:00:00Z',
      updatable: true,
    },
    busy: true,
  },
};
