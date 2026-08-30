import type { Meta, StoryObj } from '@storybook/react';
import { cities, comparison, mockFetch } from '../../stories/fixtures';
import { ComparePage } from './ComparePage';

const meta: Meta<typeof ComparePage> = {
  component: ComparePage,
  title: 'Buy/Pages/ComparePage',
  decorators: [
    (Story) => {
      mockFetch({ '/api/cities': cities, '/api/compare': comparison });
      return <Story />;
    },
  ],
};
export default meta;
export const Default: StoryObj<typeof ComparePage> = {};
