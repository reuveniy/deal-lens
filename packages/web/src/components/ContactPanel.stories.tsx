import type { Meta, StoryObj } from '@storybook/react';
import { mockFetch } from '../stories/fixtures';
import { ContactPanel } from './ContactPanel';

const meta: Meta<typeof ContactPanel> = { component: ContactPanel, title: 'Admin/ContactPanel' };
export default meta;

export const Ready: StoryObj<typeof ContactPanel> = {
  decorators: [
    (Story) => {
      mockFetch({
        '/api/admin/contact-email': { recipient: 'yoseph.reuveni@gmail.com', mailConfigured: true },
      });
      return <Story />;
    },
  ],
};

export const MailNotConfigured: StoryObj<typeof ContactPanel> = {
  decorators: [
    (Story) => {
      mockFetch({
        '/api/admin/contact-email': {
          recipient: 'yoseph.reuveni@gmail.com',
          mailConfigured: false,
        },
      });
      return <Story />;
    },
  ],
};
