import type { Meta, StoryObj } from '@storybook/react';
import { mockFetch, mortgage, nearby } from '../../stories/fixtures';
import { MortgagePage } from './MortgagePage';

const meta: Meta<typeof MortgagePage> = {
  component: MortgagePage,
  title: 'Buy/Pages/MortgagePage',
  decorators: [
    (Story) => {
      mockFetch({ '/api/nearby': nearby, '/api/mortgage': mortgage });
      return <Story />;
    },
  ],
};
export default meta;
export const Default: StoryObj<typeof MortgagePage> = {};
