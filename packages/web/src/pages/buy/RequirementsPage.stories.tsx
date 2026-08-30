import type { Meta, StoryObj } from '@storybook/react';
import { mockFetch, requirements } from '../../stories/fixtures';
import { RequirementsPage } from './RequirementsPage';

const meta: Meta<typeof RequirementsPage> = {
  component: RequirementsPage,
  title: 'Buy/Pages/RequirementsPage',
  decorators: [
    (Story) => {
      mockFetch({ '/api/requirements': requirements });
      return <Story />;
    },
  ],
};
export default meta;
export const Default: StoryObj<typeof RequirementsPage> = {};
