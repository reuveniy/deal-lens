import type { Meta, StoryObj } from '@storybook/react';
import { askFallback, askLlm, askLlmEn, askNotEnough } from '../stories/fixtures';
import { AnswerCard } from './AnswerCard';

const meta: Meta<typeof AnswerCard> = { component: AnswerCard, title: 'Buy/AnswerCard' };
export default meta;
type Story = StoryObj<typeof AnswerCard>;

export const GroundedHe: Story = { args: { response: askLlm }, parameters: { lang: 'he' } };
export const GroundedEn: Story = { args: { response: askLlmEn }, parameters: { lang: 'en' } };
export const NotEnoughData: Story = { args: { response: askNotEnough } };
export const DegradedFallback: Story = { args: { response: askFallback } };
