import type { Meta, StoryObj } from '@storybook/react';
import { ByLang } from '../stories/localeData';
import { Panel } from './Panel';

const meta: Meta<typeof Panel> = { component: Panel, title: 'Admin/Panel' };
export default meta;
type Story = StoryObj<typeof Panel>;

const content = {
  he: { title: 'מקורות נתונים', hint: 'עדכון מקור ⇒ חישוב מחדש', body: 'תוכן הפאנל' },
  en: { title: 'Data sources', hint: 'Update a source ⇒ recompute', body: 'Panel content' },
};

// RTL pane -> Hebrew copy, LTR pane -> English copy.
export const Default: Story = {
  render: () => (
    <ByLang he={content.he} en={content.en}>
      {(c) => (
        <Panel title={c.title} hint={c.hint}>
          <div style={{ fontSize: 13 }}>{c.body}</div>
        </Panel>
      )}
    </ByLang>
  ),
};
