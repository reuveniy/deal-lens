import type { Meta, StoryObj } from '@storybook/react';
import { cities, mockFetch, mortgage } from '../../stories/fixtures';
import { MortgagePage } from './MortgagePage';

const meta: Meta<typeof MortgagePage> = {
  component: MortgagePage,
  title: 'Buy/Pages/MortgagePage',
  decorators: [
    (Story) => {
      mockFetch({ '/api/cities': cities, '/api/mortgage': mortgage });
      return <Story />;
    },
  ],
};
export default meta;
export const Default: StoryObj<typeof MortgagePage> = {};
