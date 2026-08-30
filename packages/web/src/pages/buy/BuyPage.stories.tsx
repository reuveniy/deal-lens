import type { Meta, StoryObj } from '@storybook/react';
import { mockFetch, nearby } from '../../stories/fixtures';
import { BuyPage } from './BuyPage';

const meta: Meta<typeof BuyPage> = {
  component: BuyPage,
  title: 'Buy/Pages/BuyPage',
  decorators: [
    (Story) => {
      mockFetch({ '/api/nearby': nearby });
      return <Story />;
    },
  ],
};
export default meta;
export const Landing: StoryObj<typeof BuyPage> = {};
