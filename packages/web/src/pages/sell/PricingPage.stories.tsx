import type { Meta, StoryObj } from '@storybook/react';
import { cities, mockFetch, pricing, pricingNotEnough } from '../../stories/fixtures';
import { PricingPage } from './PricingPage';

const meta: Meta<typeof PricingPage> = {
  component: PricingPage,
  title: 'Sell/Pages/PricingPage',
};
export default meta;

export const Default: StoryObj<typeof PricingPage> = {
  decorators: [
    (Story) => {
      mockFetch({ '/api/sell/pricing': pricing, '/api/cities': cities });
      return <Story />;
    },
  ],
};

export const NotEnoughData: StoryObj<typeof PricingPage> = {
  decorators: [
    (Story) => {
      mockFetch({ '/api/sell/pricing': pricingNotEnough, '/api/cities': cities });
      return <Story />;
    },
  ],
};
