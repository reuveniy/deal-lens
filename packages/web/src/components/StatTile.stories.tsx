import type { Meta, StoryObj } from '@storybook/react';
import { StatTile } from './StatTile';

const meta: Meta<typeof StatTile> = {
  component: StatTile,
  title: 'Admin/StatTile',
};
export default meta;
type Story = StoryObj<typeof StatTile>;

export const Default: Story = {
  args: { label: 'עסקאות בזיכרון', value: '2,987' },
};

export const WithNote: Story = {
  args: { label: 'עלות LLM היום', value: '$11.20', note: '86% מהתקציב היומי', tone: 'good' },
};

export const Danger: Story = {
  args: { label: 'לקוחות מסומנים', value: '2', tone: 'danger' },
};
