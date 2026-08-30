import type { Meta, StoryObj } from '@storybook/react';
import { onePager } from '../stories/fixtures';
import { AreaHeatmap } from './AreaHeatmap';

const meta: Meta<typeof AreaHeatmap> = { component: AreaHeatmap, title: 'Buy/AreaHeatmap' };
export default meta;
export const Default: StoryObj<typeof AreaHeatmap> = {
  args: { neighborhoods: onePager.neighborhoods },
};
