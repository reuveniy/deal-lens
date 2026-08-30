import type { Meta, StoryObj } from '@storybook/react';
import { cities, mockFetch, refinance } from '../../stories/fixtures';
import { RefinancePage } from './RefinancePage';

const meta: Meta<typeof RefinancePage> = {
  component: RefinancePage,
  title: 'Advisors/Pages/RefinancePage',
  decorators: [
    (Story) => {
      mockFetch({ '/api/cities': cities, '/api/advisors/refinance': refinance });
      return <Story />;
    },
  ],
};
export default meta;
export const Default: StoryObj<typeof RefinancePage> = {};
