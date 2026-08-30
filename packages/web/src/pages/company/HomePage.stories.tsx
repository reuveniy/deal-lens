import type { Meta, StoryObj } from '@storybook/react';
import { mockFetch, pulse } from '../../stories/fixtures';
import { HomePage } from './HomePage';

const meta: Meta<typeof HomePage> = {
  component: HomePage,
  title: 'Company/HomePage',
  decorators: [
    (Story) => {
      mockFetch({ '/api/pulse': pulse });
      return <Story />;
    },
  ],
};
export default meta;
export const Default: StoryObj<typeof HomePage> = {};
