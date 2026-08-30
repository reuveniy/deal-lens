import type { Meta, StoryObj } from '@storybook/react';
import { cities, mockFetch, renovation, renovationThin } from '../../stories/fixtures';
import { RenovationPage } from './RenovationPage';

const meta: Meta<typeof RenovationPage> = {
  component: RenovationPage,
  title: 'Sell/Pages/RenovationPage',
};
export default meta;

export const Default: StoryObj<typeof RenovationPage> = {
  decorators: [
    (Story) => {
      mockFetch({ '/api/sell/renovation': renovation, '/api/cities': cities });
      return <Story />;
    },
  ],
};

export const NotEnoughData: StoryObj<typeof RenovationPage> = {
  decorators: [
    (Story) => {
      mockFetch({ '/api/sell/renovation': renovationThin, '/api/cities': cities });
      return <Story />;
    },
  ],
};
