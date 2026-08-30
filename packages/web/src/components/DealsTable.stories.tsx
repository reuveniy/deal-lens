import type { Meta, StoryObj } from '@storybook/react';
import { useTranslation } from 'react-i18next';
import { sampleDeals, sampleDealsEn } from '../stories/fixtures';
import { DealsTable } from './DealsTable';

const meta: Meta<typeof DealsTable> = { component: DealsTable, title: 'Buy/DealsTable' };
export default meta;
type Story = StoryObj<typeof DealsTable>;

function Localized() {
  const { i18n } = useTranslation();
  return <DealsTable deals={i18n.language === 'en' ? sampleDealsEn : sampleDeals} total={164} />;
}
export const Default: Story = { render: () => <Localized /> };
export const Empty: Story = { args: { deals: [], total: 0 } };
