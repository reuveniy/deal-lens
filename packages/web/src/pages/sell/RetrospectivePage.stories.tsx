import type { Meta, StoryObj } from '@storybook/react';
import { cities, mockFetch, retrospective, retrospectiveThin } from '../../stories/fixtures';
import { RetrospectivePage } from './RetrospectivePage';

const meta: Meta<typeof RetrospectivePage> = {
  component: RetrospectivePage,
  title: 'Sell/Pages/RetrospectivePage',
};
export default meta;

export const Default: StoryObj<typeof RetrospectivePage> = {
  decorators: [
    (Story) => {
      mockFetch({ '/api/sell/retrospective': retrospective, '/api/cities': cities });
      return <Story />;
    },
  ],
};

export const NotEnoughData: StoryObj<typeof RetrospectivePage> = {
  decorators: [
    (Story) => {
      mockFetch({ '/api/sell/retrospective': retrospectiveThin, '/api/cities': cities });
      return <Story />;
    },
  ],
};
