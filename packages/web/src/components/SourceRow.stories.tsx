import type { Meta, StoryObj } from '@storybook/react';
import { SourceRow } from './SourceRow';

const meta: Meta<typeof SourceRow> = {
  component: SourceRow,
  title: 'Admin/SourceRow',
  args: { onUpdate: () => {} },
};
export default meta;
type Story = StoryObj<typeof SourceRow>;

export const Deals: Story = {
  args: {
    source: {
      id: 'deals',
      label: 'עסקאות (nadlan.gov.il)',
      rows: 2987,
      files: 4,
      fetchedAt: '2026-08-29T15:00:00Z',
      updatable: true,
    },
    busy: false,
  },
};

export const MadlanWithQuality: Story = {
  args: {
    source: {
      id: 'madlan',
      label: 'דגימת מדלן (קובץ האתגר)',
      rows: 530,
      files: 1,
      fetchedAt: '2026-08-27T00:00:00Z',
      updatable: false,
    },
    busy: false,
    quality: [
      {
        id: 'duplicate_deal_id',
        label: 'שורות עם deal_id כפול',
        count: 10,
        classification: 'error',
        reasoning:
          'אותו deal_id מופיע ביותר משורה אחת — שגיאת נתונים. שכבת הניקוי בזיכרון מסירה את הכפילויות בטעינה, כך שהחנות שומרת רשומה אחת בלבד לכל מזהה.',
      },
      {
        id: 'non_boolean_flags',
        label: 'ערכים לא-בוליאניים בעמודות has_*',
        count: 8,
        classification: 'plausible_edge_case',
        reasoning:
          'עמודות has_* מכילות סמנים לא-בוליאניים (כן/לא, ריק, nan). המקור משתמש בערכים חופשיים; הטעינה ממירה אותם לבוליאני או ל-null, כך שאין צורך בהתערבות.',
      },
      {
        id: 'empty_city',
        label: 'שורות ללא עיר',
        count: 2,
        classification: 'needs_human',
        reasoning:
          'חלק מהשורות חסרות עיר. ייתכן שזה לגיטימי (רשומה חלקית מהמקור) וייתכן שזו שגיאת המרה — שווה בדיקה אנושית לפני שמייחסים לעיר כלשהי.',
      },
    ],
  },
};

export const Updating: Story = {
  args: {
    source: {
      id: 'settlements',
      label: 'יישובים (data.gov.il)',
      rows: 1310,
      files: 1,
      fetchedAt: '2026-08-29T15:00:00Z',
      updatable: true,
    },
    busy: true,
  },
};
