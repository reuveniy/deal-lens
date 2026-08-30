import type { Meta, StoryObj } from '@storybook/react';
import { cities, mockFetch, workbench } from '../../stories/fixtures';
import { WorkbenchPage } from './WorkbenchPage';

const meta: Meta<typeof WorkbenchPage> = {
  component: WorkbenchPage,
  title: 'Advisors/Pages/WorkbenchPage',
  decorators: [
    (Story) => {
      mockFetch({ '/api/cities': cities, '/api/advisors/workbench': workbench });
      return <Story />;
    },
  ],
};
export default meta;

export const Default: StoryObj<typeof WorkbenchPage> = {};
