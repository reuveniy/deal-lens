import type { Meta, StoryObj } from '@storybook/react';
import { ByLang } from '../stories/localeData';
import { MarkdownLite } from './MarkdownLite';

const meta: Meta<typeof MarkdownLite> = {
  component: MarkdownLite,
  title: 'Components/MarkdownLite',
};
export default meta;

const heText =
  'המחיר המבוקש **גבוה ב-4.4%** מהחציון.\n• עסקה N5000-0005 נסגרה ב-4,610,000 ₪.\n• הציעו קרוב לחציון.';
const enText =
  'The asking price is **4.4% above** the median.\n• Deal N5000-0005 closed at 4,610,000 ₪.\n• Offer near the median.';

// RTL pane -> Hebrew markdown, LTR pane -> English markdown.
export const Default: StoryObj<typeof MarkdownLite> = {
  render: () => (
    <ByLang he={heText} en={enText}>
      {(text) => <MarkdownLite text={text} />}
    </ByLang>
  ),
};
