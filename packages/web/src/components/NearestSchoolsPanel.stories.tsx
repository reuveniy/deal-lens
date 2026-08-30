import type { Meta, StoryObj } from '@storybook/react';
import { dealSchools, dealSchoolsEn, dealSchoolsNotLocated, mockFetch } from '../stories/fixtures';
import { seedByLocale } from '../stories/localeData';
import { NearestSchoolsPanel } from './NearestSchoolsPanel';

const meta: Meta<typeof NearestSchoolsPanel> = {
  component: NearestSchoolsPanel,
  title: 'Buy/NearestSchoolsPanel',
  args: { dealId: 'N5000-0001' },
};
export default meta;

// School names are data; the panel fetches ['deal-schools', dealId], so seed a
// per-pane client — RTL pane Hebrew names, LTR pane English names.
export const Located: StoryObj<typeof NearestSchoolsPanel> = {
  decorators: [
    seedByLocale(
      [[['deal-schools', 'N5000-0001'], dealSchools]],
      [[['deal-schools', 'N5000-0001'], dealSchoolsEn]],
    ),
  ],
};
export const NotLocated: StoryObj<typeof NearestSchoolsPanel> = {
  decorators: [
    (Story) => {
      mockFetch({ '/schools': dealSchoolsNotLocated });
      return <Story />;
    },
  ],
};
