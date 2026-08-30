import type { Meta, StoryObj } from '@storybook/react';
import { AboutPage } from './AboutPage';

const meta: Meta<typeof AboutPage> = {
  component: AboutPage,
  title: 'Company/AboutPage',
};
export default meta;
export const Default: StoryObj<typeof AboutPage> = {};
