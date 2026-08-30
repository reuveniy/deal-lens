import type { Meta, StoryObj } from '@storybook/react';
import { useTranslation } from 'react-i18next';
import { askFallback, askLlm, askLlmEn, askNotEnough } from '../stories/fixtures';
import { AnswerCard } from './AnswerCard';

const meta: Meta<typeof AnswerCard> = { component: AnswerCard, title: 'Buy/AnswerCard' };
export default meta;
type Story = StoryObj<typeof AnswerCard>;

// RTL pane -> Hebrew narration, LTR pane -> English narration.
function Grounded() {
  const { i18n } = useTranslation();
  return <AnswerCard response={i18n.language === 'en' ? askLlmEn : askLlm} />;
}
export const GroundedAnswer: Story = { render: () => <Grounded /> };
export const NotEnoughData: Story = { args: { response: askNotEnough } };
export const DegradedFallback: Story = { args: { response: askFallback } };
