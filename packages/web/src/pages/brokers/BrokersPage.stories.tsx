import type { Meta, StoryObj } from '@storybook/react';
import { BrokersPage } from './BrokersPage';

const meta: Meta<typeof BrokersPage> = {
  component: BrokersPage,
  title: 'Brokers/Pages/BrokersPage',
};
export default meta;
export const Default: StoryObj<typeof BrokersPage> = {};
