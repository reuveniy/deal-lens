import type { Meta, StoryObj } from '@storybook/react';
import { cities, listing, mockFetch } from '../../stories/fixtures';
import { ListingPage } from './ListingPage';

const meta: Meta<typeof ListingPage> = {
  component: ListingPage,
  title: 'Brokers/Pages/ListingPage',
};
export default meta;
type Story = StoryObj<typeof ListingPage>;

export const Default: Story = {
  decorators: [
    (Story) => {
      mockFetch({ '/api/brokers/listing': listing, '/api/cities': cities });
      return <Story />;
    },
  ],
};
