import type { Meta, StoryObj } from '@storybook/react';
import { seedByLocale } from '../stories/localeData';
import { SourcePreview, type SourcePreviewData } from './SourcePreview';

const dataHe: SourcePreviewData = {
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
      original: {
        deal_id: 1,
        city: 5000,
        street: 'מרדכי זעירא 11',
        floor: 'שניה',
        size_sqm: 72,
        price_nis: 3450000,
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
      original: { deal_id: 1, deal_date: '2012-06-07', price_nis: 2150000, floor: 'שניה' },
    },
  ],
};

// The server localizes the cleaned rows by `?locale=`; the LTR pane sees Latin
// place names (the `original` column keeps the raw source values in both panes).
const dataEn: SourcePreviewData = {
  ...dataHe,
  rows: dataHe.rows.map((r) => ({
    ...r,
    clean: {
      ...r.clean,
      city: 'Tel Aviv-Yafo',
      street: 'Mordechai Zeira',
    },
  })),
};

const meta: Meta<typeof SourcePreview> = {
  component: SourcePreview,
  title: 'Admin/SourcePreview',
};
export default meta;
type Story = StoryObj<typeof SourcePreview>;

// SourcePreview fetches via useQuery with a locale-independent key, so the two
// panes would share one cache entry — seed a per-pane client instead (the query
// key is ['admin','preview', sourceId, page, search]).
export const Deals: Story = {
  decorators: [
    seedByLocale(
      [[['admin', 'preview', 'deals', 0, ''], dataHe]],
      [[['admin', 'preview', 'deals', 0, ''], dataEn]],
    ),
  ],
  args: {
    sourceId: 'deals',
    fetchPreview: async (_id: string, _offset: number, _search: string) => dataHe,
  },
};
