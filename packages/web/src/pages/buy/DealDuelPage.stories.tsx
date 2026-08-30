import type { Meta, StoryObj } from '@storybook/react';
import { cities, fairDeal, mockFetch } from '../../stories/fixtures';
import { DealDuelPage } from './DealDuelPage';

const duel = {
  a: fairDeal,
  b: { ...fairDeal, verdict: 'below', deltaPct: -6.2 },
  betterValue: 'b',
  verdict: 'דירה ב׳ מתומחרת כ-6% מתחת לחציון האזור, לעומת דירה א׳ שמעט מעל. ב׳ היא הערך הטוב יותר.',
};

const meta: Meta<typeof DealDuelPage> = {
  component: DealDuelPage,
  title: 'Buy/Pages/DealDuelPage',
  decorators: [
    (Story) => {
      mockFetch({ '/api/cities': cities, '/api/duel': duel });
      return <Story />;
    },
  ],
};
export default meta;
export const Default: StoryObj<typeof DealDuelPage> = {};
