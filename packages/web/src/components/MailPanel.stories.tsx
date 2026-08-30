import type { Meta, StoryObj } from '@storybook/react';
import { mockFetch } from '../stories/fixtures';
import { MailPanel } from './MailPanel';

const meta: Meta<typeof MailPanel> = { component: MailPanel, title: 'Admin/MailPanel' };
export default meta;

export const Configured: StoryObj<typeof MailPanel> = {
  decorators: [
    (Story) => {
      mockFetch({ '/api/admin/mail': { configured: true, address: 'sender@gmail.com' } });
      return <Story />;
    },
  ],
};
export const NotConfigured: StoryObj<typeof MailPanel> = {
  decorators: [
    (Story) => {
      mockFetch({ '/api/admin/mail': { configured: false, address: null } });
      return <Story />;
    },
  ],
};
