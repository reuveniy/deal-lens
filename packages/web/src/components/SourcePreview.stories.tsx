import type { Meta, StoryObj } from '@storybook/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SourcePreview, type SourcePreviewData } from './SourcePreview';

const data: SourcePreviewData = {
  source: 'deals',
  total: 9191,
  offset: 0,
  limit: 100,
  columns: ['deal_id', 'city', 'street', 'rooms', 'size_sqm', 'floor', 'deal_date', 'price_nis'],
  rows: [
    {
      clean: {
        deal_id: 'N5000-0001',
        city: 'תל אביב-יפו',
        street: 'מרדכי זעירא',
        rooms: 3,
        size_sqm: 72,
        floor: 2,
        deal_date: '2026-07-06',
        price_nis: 3450000,
      },
      raw: {
        row_id: 1,
        settlmentID: 5000,
        address: 'מרדכי זעירא 11',
        floor: 'שניה',
        assetArea: 72,
        dealAmount: 3450000,
      },
    },
    {
      clean: {
        deal_id: 'N5000-0001-P1',
        city: 'תל אביב-יפו',
        street: 'מרדכי זעירא',
        rooms: 3,
        size_sqm: 72,
        floor: 2,
        deal_date: '2012-06-07',
        price_nis: 2150000,
      },
      raw: { prev_of: 1, dealDate: '2012-06-07', dealAmount: 2150000, floor: 'שניה' },
    },
  ],
};

const meta: Meta<typeof SourcePreview> = {
  component: SourcePreview,
  title: 'Admin/SourcePreview',
  decorators: [
    (Story) => (
      <QueryClientProvider client={new QueryClient()}>
        <Story />
      </QueryClientProvider>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof SourcePreview>;

export const Deals: Story = {
  args: {
    sourceId: 'deals',
    fetchPreview: async () => data,
  },
};
