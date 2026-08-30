import type { Meta, StoryObj } from '@storybook/react';
import { ByLang } from '../stories/localeData';
import { StatTile } from './StatTile';

const meta: Meta<typeof StatTile> = {
  component: StatTile,
  title: 'Admin/StatTile',
};
export default meta;
type Story = StoryObj<typeof StatTile>;

// RTL pane -> Hebrew label/note, LTR pane -> English.
export const Default: Story = {
  render: () => (
    <ByLang he={{ label: 'עסקאות בזיכרון' }} en={{ label: 'Deals in memory' }}>
      {(c) => <StatTile label={c.label} value="2,987" />}
    </ByLang>
  ),
};

export const WithNote: Story = {
  render: () => (
    <ByLang
      he={{ label: 'עלות LLM היום', note: '86% מהתקציב היומי' }}
      en={{ label: 'LLM cost today', note: '86% of the daily budget' }}
    >
      {(c) => <StatTile label={c.label} value="$11.20" note={c.note} tone="good" />}
    </ByLang>
  ),
};

export const Danger: Story = {
  render: () => (
    <ByLang he={{ label: 'לקוחות מסומנים' }} en={{ label: 'Flagged clients' }}>
      {(c) => <StatTile label={c.label} value="2" tone="danger" />}
    </ByLang>
  ),
};
