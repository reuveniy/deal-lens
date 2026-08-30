import type { Meta, StoryObj } from '@storybook/react';
import { LegalPage } from './LegalPage';

const meta: Meta<typeof LegalPage> = {
  component: LegalPage,
  title: 'Company/LegalPage',
};
export default meta;

export const Terms: StoryObj<typeof LegalPage> = { args: { kind: 'terms' } };
export const Privacy: StoryObj<typeof LegalPage> = { args: { kind: 'privacy' } };
export const Accessibility: StoryObj<typeof LegalPage> = { args: { kind: 'accessibility' } };
export const DataSources: StoryObj<typeof LegalPage> = { args: { kind: 'data-sources' } };
