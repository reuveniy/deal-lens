import type { Meta, StoryObj } from '@storybook/react';
import { meLoggedIn, meLoggedOut, mockFetch } from '../stories/fixtures';
import { AccountMenu } from './AccountMenu';

const meta: Meta<typeof AccountMenu> = { component: AccountMenu, title: 'Auth/AccountMenu' };
export default meta;

export const SignedOut: StoryObj<typeof AccountMenu> = {
  decorators: [
    (Story) => {
      mockFetch({ '/api/auth/me': meLoggedOut });
      return <Story />;
    },
  ],
};
export const SignedIn: StoryObj<typeof AccountMenu> = {
  decorators: [
    (Story) => {
      mockFetch({ '/api/auth/me': meLoggedIn });
      return <Story />;
    },
  ],
};
