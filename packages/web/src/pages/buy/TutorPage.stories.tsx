import type { Meta, StoryObj } from '@storybook/react';
import { mockFetch, tutorGrade, tutorQuestion, tutorQuestionEn } from '../../stories/fixtures';
import { seedByLocale } from '../../stories/localeData';
import { TutorPage } from './TutorPage';

const meta: Meta<typeof TutorPage> = {
  component: TutorPage,
  title: 'Buy/Pages/TutorPage',
  // The prompt is data (Hebrew at source); seed the ['tutor'] query per pane.
  // The grade route (numbers + i18n verdict) is language-neutral, kept as a mock
  // for the submit interaction.
  decorators: [
    seedByLocale([[['tutor'], tutorQuestion]], [[['tutor'], tutorQuestionEn]]),
    (Story) => {
      mockFetch({ '/api/tutor/grade': tutorGrade });
      return <Story />;
    },
  ],
};
export default meta;
export const Default: StoryObj<typeof TutorPage> = {};
