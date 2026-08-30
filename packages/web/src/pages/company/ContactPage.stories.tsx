import type { Meta, StoryObj } from '@storybook/react';
import { mockFetch } from '../../stories/fixtures';
import { ContactPage } from './ContactPage';

const meta: Meta<typeof ContactPage> = {
  component: ContactPage,
  title: 'Company/ContactPage',
  decorators: [
    (Story) => {
      mockFetch({ '/api/contact': { ok: true } });
      return <Story />;
    },
  ],
};
export default meta;
export const Default: StoryObj<typeof ContactPage> = {};
