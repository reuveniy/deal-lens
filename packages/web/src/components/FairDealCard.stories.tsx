import type { Meta, StoryObj } from '@storybook/react';
import { fairDeal } from '../stories/fixtures';
import { FairDealCard } from './FairDealCard';

const meta: Meta<typeof FairDealCard> = { component: FairDealCard, title: 'Buy/FairDealCard' };
export default meta;
type Story = StoryObj<typeof FairDealCard>;

export const Above: Story = { args: { result: fairDeal } };
export const Fair: Story = {
  args: { result: { ...fairDeal, verdict: 'fair', deltaPct: 1.2, askingPpsqm: 48200 } },
};
export const WellBelow: Story = {
  args: { result: { ...fairDeal, verdict: 'well_below', deltaPct: -18, askingPpsqm: 39000 } },
};
export const NotEnough: Story = {
  args: {
    result: {
      ...fairDeal,
      verdict: 'not_enough_data',
      comps: 2,
      compMedianPpsqm: null,
      deltaPct: null,
    },
  },
};
