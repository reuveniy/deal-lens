import type { Meta, StoryObj } from '@storybook/react';
import { mockFetch } from '../stories/fixtures';
import { GoogleOAuthPanel } from './GoogleOAuthPanel';

const meta: Meta<typeof GoogleOAuthPanel> = {
  component: GoogleOAuthPanel,
  title: 'Admin/GoogleOAuthPanel',
};
export default meta;

export const Configured: StoryObj<typeof GoogleOAuthPanel> = {
  decorators: [
    (Story) => {
      mockFetch({
        '/api/admin/google-oauth': {
          configured: true,
          clientIdLast4: 'a1b2',
          hasSecret: true,
          updatedAt: '2026-08-30T10:00:00Z',
          source: 'admin',
        },
      });
      return <Story />;
    },
  ],
};
export const NotConfigured: StoryObj<typeof GoogleOAuthPanel> = {
  decorators: [
    (Story) => {
      mockFetch({
        '/api/admin/google-oauth': {
          configured: false,
          clientIdLast4: null,
          hasSecret: false,
          updatedAt: null,
          source: 'none',
        },
      });
      return <Story />;
    },
  ],
};
