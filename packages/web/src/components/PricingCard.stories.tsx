import type { Meta, StoryObj } from '@storybook/react';
import { pricing, pricingNotEnough } from '../stories/fixtures';
import { PricingCard } from './PricingCard';

const meta: Meta<typeof PricingCard> = { component: PricingCard, title: 'Sell/PricingCard' };
export default meta;
type Story = StoryObj<typeof PricingCard>;

export const Moderate: Story = { args: { result: pricing } };
export const Tight: Story = {
  args: {
    result: { ...pricing, confidence: 'tight', low: 3350000, high: 3620000, bandWidthPct: 0.08 },
  },
};
export const Wide: Story = {
  args: {
    result: { ...pricing, confidence: 'wide', low: 2600000, high: 4400000, bandWidthPct: 0.52 },
  },
};
export const NotEnough: Story = { args: { result: pricingNotEnough } };
