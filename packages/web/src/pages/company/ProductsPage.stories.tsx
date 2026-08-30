import type { Meta, StoryObj } from '@storybook/react';
import { ProductsPage } from './ProductsPage';

const meta: Meta<typeof ProductsPage> = {
  component: ProductsPage,
  title: 'Company/ProductsPage',
};
export default meta;
export const Default: StoryObj<typeof ProductsPage> = {};
