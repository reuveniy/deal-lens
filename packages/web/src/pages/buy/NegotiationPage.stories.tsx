import type { Meta, StoryObj } from '@storybook/react';
import { cities, mockFetch, negotiation } from '../../stories/fixtures';
import { NegotiationPage } from './NegotiationPage';

const meta: Meta<typeof NegotiationPage> = {
  component: NegotiationPage,
  title: 'Buy/Pages/NegotiationPage',
  decorators: [
    (Story) => {
      mockFetch({ '/api/cities': cities, '/api/negotiation': negotiation });
      return <Story />;
    },
  ],
};
export default meta;
export const Default: StoryObj<typeof NegotiationPage> = {};
