import type { Meta, StoryObj } from '@storybook/react';
import { cities, fairDeal, mockFetch } from '../../stories/fixtures';
import { FairDealPage } from './FairDealPage';

const meta: Meta<typeof FairDealPage> = {
  component: FairDealPage,
  title: 'Buy/Pages/FairDealPage',
  decorators: [
    (Story) => {
      mockFetch({ '/api/fairdeal': fairDeal, '/api/cities': cities });
      return <Story />;
    },
  ],
};
export default meta;
export const Default: StoryObj<typeof FairDealPage> = {};
