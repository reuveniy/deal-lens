import type { Meta, StoryObj } from '@storybook/react';
import { cities, flipScreener, flipScreenerEn, mockFetch } from '../../stories/fixtures';
import { ByLang } from '../../stories/localeData';
import { FlipScreenerPage, OpportunityCard } from './FlipScreenerPage';

const meta: Meta<typeof FlipScreenerPage> = {
  component: FlipScreenerPage,
  title: 'Invest/Pages/FlipScreenerPage',
  decorators: [
    (Story) => {
      mockFetch({ '/api/cities': cities, '/api/invest/screener': flipScreener });
      return <Story />;
    },
  ],
};
export default meta;

export const Default: StoryObj<typeof FlipScreenerPage> = {};

// The ranked-opportunity card in both its states: a grounded thesis (top,
// enough data) and the refuse-when-thin state (insufficient sample).
export const Opportunities: StoryObj<typeof OpportunityCard> = {
  render: () => (
    <ByLang he={flipScreener.opportunities} en={flipScreenerEn.opportunities}>
      {(opportunities) => (
        <div className="mx-auto flex max-w-4xl flex-col gap-4 px-6 py-8">
          {opportunities.map((opp, i) => (
            <OpportunityCard key={opp.deal.deal_id} opp={opp} rank={i + 1} />
          ))}
        </div>
      )}
    </ByLang>
  ),
};
