import type { Meta, StoryObj } from '@storybook/react';
import { cities, meLoggedIn, meLoggedOut, mockFetch, mortgage } from '../../stories/fixtures';
import { MortgagePage } from './MortgagePage';

const meta: Meta<typeof MortgagePage> = {
  component: MortgagePage,
  title: 'Buy/Pages/MortgagePage',
};
export default meta;

export const LoggedOut: StoryObj<typeof MortgagePage> = {
  decorators: [
    (Story) => {
      mockFetch({ '/api/cities': cities, '/api/mortgage': mortgage, '/api/auth/me': meLoggedOut });
      return <Story />;
    },
  ],
};

export const LoggedIn: StoryObj<typeof MortgagePage> = {
  decorators: [
    (Story) => {
      mockFetch({ '/api/cities': cities, '/api/mortgage': mortgage, '/api/auth/me': meLoggedIn });
      return <Story />;
    },
  ],
};
