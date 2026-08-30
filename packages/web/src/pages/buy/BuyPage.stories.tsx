import type { Meta, StoryObj } from '@storybook/react';
import { nearby, nearbyEn } from '../../stories/fixtures';
import { seedByLocale } from '../../stories/localeData';
import { BuyPage } from './BuyPage';

const meta: Meta<typeof BuyPage> = {
  component: BuyPage,
  title: 'Buy/Pages/BuyPage',
  // The "deals in your area" strip renders the ['nearby'] query; seed it per pane
  // so the RTL pane shows Hebrew deals and the LTR pane English deals.
  decorators: [seedByLocale([[['nearby'], nearby]], [[['nearby'], nearbyEn]])],
};
export default meta;
export const Landing: StoryObj<typeof BuyPage> = {};
