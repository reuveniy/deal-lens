import type { Meta, StoryObj } from '@storybook/react';
import { askLlm, cities, mockFetch, onePager } from '../../stories/fixtures';
import { SearchPage } from './SearchPage';

const meta: Meta<typeof SearchPage> = {
  component: SearchPage,
  title: 'Buy/Pages/SearchPage',
  decorators: [
    (Story) => {
      mockFetch({ '/api/cities': cities, '/api/query': askLlm.result, '/api/onepager/': onePager });
      return <Story />;
    },
  ],
};
export default meta;
export const Default: StoryObj<typeof SearchPage> = {};
