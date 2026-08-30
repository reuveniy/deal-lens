import type { Meta, StoryObj } from '@storybook/react';
import { askFallback, askLlm, askNotEnough } from '../stories/fixtures';
import { AnswerCard } from './AnswerCard';

const meta: Meta<typeof AnswerCard> = {
  component: AnswerCard,
  title: 'Buy/AnswerCard',
};
export default meta;
type Story = StoryObj<typeof AnswerCard>;

export const Grounded: Story = { args: { response: askLlm } };
export const NotEnoughData: Story = { args: { response: askNotEnough } };
export const DegradedFallback: Story = { args: { response: askFallback } };
