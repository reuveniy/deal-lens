import type { Meta, StoryObj } from '@storybook/react';
import { cities, equityRadar, mockFetch } from '../../stories/fixtures';
import { EquityRadarPage, LeadCard } from './EquityRadarPage';

const meta: Meta<typeof EquityRadarPage> = {
  component: EquityRadarPage,
  title: 'Invest/Pages/EquityRadarPage',
  decorators: [
    (Story) => {
      mockFetch({ '/api/cities': cities, '/api/invest/equity': equityRadar });
      return <Story />;
    },
  ],
};
export default meta;

export const Default: StoryObj<typeof EquityRadarPage> = {};

// The ranked-lead card in both its states: a grounded thesis (top, enough data)
// and the refuse-when-thin state (insufficient area sample).
export const Leads: StoryObj<typeof LeadCard> = {
  render: () => (
    <div className="mx-auto flex max-w-4xl flex-col gap-4 px-6 py-8">
      {equityRadar.leads.map((lead, i) => (
        <LeadCard key={lead.asset.deal_id} lead={lead} rank={i + 1} />
      ))}
    </div>
  ),
};
