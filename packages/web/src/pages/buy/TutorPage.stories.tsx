import type { Meta, StoryObj } from '@storybook/react';
import { mockFetch, tutorGrade, tutorQuestion } from '../../stories/fixtures';
import { TutorPage } from './TutorPage';

const meta: Meta<typeof TutorPage> = {
  component: TutorPage,
  title: 'Buy/Pages/TutorPage',
  decorators: [
    (Story) => {
      mockFetch({ '/api/tutor/question': tutorQuestion, '/api/tutor/grade': tutorGrade });
      return <Story />;
    },
  ],
};
export default meta;
export const Default: StoryObj<typeof TutorPage> = {};
