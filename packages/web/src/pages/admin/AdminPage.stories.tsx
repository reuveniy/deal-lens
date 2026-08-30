import type { Meta, StoryObj } from '@storybook/react';
import { adminOverview, mockFetch } from '../../stories/fixtures';
import { AdminPage } from './AdminPage';

const meta: Meta<typeof AdminPage> = {
  component: AdminPage,
  title: 'Admin/Pages/AdminPage',
  decorators: [
    (Story) => {
      mockFetch({
        '/api/auth/me': { email: 'admin@deallens.co', isAdmin: true },
        '/api/admin/overview': adminOverview,
        '/api/admin/scraper-flags': { flags: [] },
        '/api/admin/llm-key': adminOverview.llm.provider
          ? {
              provider: 'anthropic',
              keyLast4: '8f2k',
              validatedAt: adminOverview.llm.validatedAt,
              valid: true,
              keyKind: 'api-key',
              workspaceId: null,
            }
          : {},
      });
      return <Story />;
    },
  ],
};
export default meta;
export const Dashboard: StoryObj<typeof AdminPage> = {};
