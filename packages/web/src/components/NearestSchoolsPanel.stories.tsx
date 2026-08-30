import type { Meta, StoryObj } from '@storybook/react';
import { dealSchools, dealSchoolsNotLocated, mockFetch } from '../stories/fixtures';
import { NearestSchoolsPanel } from './NearestSchoolsPanel';

const meta: Meta<typeof NearestSchoolsPanel> = {
  component: NearestSchoolsPanel,
  title: 'Buy/NearestSchoolsPanel',
  args: { dealId: 'N5000-0001' },
};
export default meta;

export const Located: StoryObj<typeof NearestSchoolsPanel> = {
  decorators: [
    (Story) => {
      mockFetch({ '/schools': dealSchools });
      return <Story />;
    },
  ],
};
export const NotLocated: StoryObj<typeof NearestSchoolsPanel> = {
  decorators: [
    (Story) => {
      mockFetch({ '/schools': dealSchoolsNotLocated });
      return <Story />;
    },
  ],
};
