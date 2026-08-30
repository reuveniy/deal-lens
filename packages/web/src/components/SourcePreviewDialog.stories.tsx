import type { Meta, StoryObj } from '@storybook/react';
import { SourcePreviewDialog } from './SourcePreviewDialog';

const meta: Meta<typeof SourcePreviewDialog> = {
  component: SourcePreviewDialog,
  title: 'Admin/SourcePreviewDialog',
  args: {
    sourceId: 'deals',
    sourceLabel: 'עסקאות (nadlan.gov.il)',
    onClose: () => {},
    fetchPreview: async (_id: string, _offset: number, _search: string) => ({
      source: 'deals',
      total: 9191,
      offset: 0,
      limit: 100,
      columns: ['deal_id', 'city', 'rooms', 'price_nis'],
      rows: [
        {
          clean: { deal_id: 'N5000-0001', city: 'תל אביב-יפו', rooms: 3, price_nis: 3450000 },
          original: { city: 5000, rooms: '3 חדרים' },
        },
      ],
    }),
  },
};
export default meta;
type Story = StoryObj<typeof SourcePreviewDialog>;

export const Open: Story = {};
