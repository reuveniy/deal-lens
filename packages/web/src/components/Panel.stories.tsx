import type { Meta, StoryObj } from '@storybook/react';
import { Panel } from './Panel';

const meta: Meta<typeof Panel> = { component: Panel, title: 'Admin/Panel' };
export default meta;
type Story = StoryObj<typeof Panel>;

export const Default: Story = {
  args: {
    title: 'מקורות נתונים',
    hint: 'עדכון מקור ⇒ חישוב מחדש',
    children: <div style={{ fontSize: 13 }}>תוכן הפאנל</div>,
  },
};
