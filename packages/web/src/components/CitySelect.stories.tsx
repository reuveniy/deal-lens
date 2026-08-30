import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { cities, mockFetch } from '../stories/fixtures';
import { CitySelect } from './CitySelect';

const meta: Meta<typeof CitySelect> = {
  component: CitySelect,
  title: 'Components/CitySelect',
  decorators: [
    (Story) => {
      mockFetch({ '/api/cities': cities });
      return <Story />;
    },
  ],
};
export default meta;

export const Default: StoryObj<typeof CitySelect> = {
  render: () => {
    const [v, setV] = useState('');
    return <CitySelect value={v} onChange={setV} anyLabel="כל עיר" />;
  },
};
