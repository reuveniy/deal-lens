import type { Meta, StoryObj } from '@storybook/react';
import { cities, mockFetch, reality } from '../../stories/fixtures';
import { RealityPage } from './RealityPage';

const meta: Meta<typeof RealityPage> = {
  component: RealityPage,
  title: 'Buy/Pages/RealityPage',
  decorators: [
    (Story) => {
      mockFetch({ '/api/cities': cities, '/api/reality': reality });
      return <Story />;
    },
  ],
};
export default meta;
export const Default: StoryObj<typeof RealityPage> = {};
