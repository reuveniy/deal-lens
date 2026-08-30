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

export const MadlanWithQuality: Story = {
  args: {
    source: {
      id: 'madlan',
      label: 'דגימת מדלן (קובץ האתגר)',
      rows: 530,
      files: 1,
      fetchedAt: '2026-08-27T00:00:00Z',
      updatable: false,
    },
    busy: false,
    quality: [
      { id: 'duplicate_deal_id', label: 'שורות עם deal_id כפול', count: 10 },
      { id: 'exact_duplicate_rows', label: 'שורות כפולות במדויק', count: 6 },
    ],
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
