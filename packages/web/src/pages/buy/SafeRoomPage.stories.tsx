import type { Meta, StoryObj } from '@storybook/react';
import { cities, mockFetch, safeRoom } from '../../stories/fixtures';
import { SafeRoomPage } from './SafeRoomPage';

const meta: Meta<typeof SafeRoomPage> = {
  component: SafeRoomPage,
  title: 'Buy/Pages/SafeRoomPage',
  decorators: [
    (Story) => {
      mockFetch({ '/api/safe-room-cities': cities, '/api/safe-room-premium': safeRoom });
      return <Story />;
    },
  ],
};
export default meta;
export const Default: StoryObj<typeof SafeRoomPage> = {};
