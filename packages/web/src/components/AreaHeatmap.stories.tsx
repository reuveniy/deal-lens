import type { Meta, StoryObj } from '@storybook/react';
import { onePager, onePagerEn } from '../stories/fixtures';
import { ByLang } from '../stories/localeData';
import { AreaHeatmap } from './AreaHeatmap';

const meta: Meta<typeof AreaHeatmap> = { component: AreaHeatmap, title: 'Buy/AreaHeatmap' };
export default meta;

// RTL pane -> Hebrew neighborhood names, LTR pane -> Latin names.
export const Default: StoryObj<typeof AreaHeatmap> = {
  render: () => (
    <ByLang he={onePager.neighborhoods} en={onePagerEn.neighborhoods}>
      {(neighborhoods) => <AreaHeatmap neighborhoods={neighborhoods} />}
    </ByLang>
  ),
};
