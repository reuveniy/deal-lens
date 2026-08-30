import type { Meta, StoryObj } from '@storybook/react';
import { LoginGate } from './LoginGate';

const meta: Meta<typeof LoginGate> = {
  component: LoginGate,
  title: 'Auth/LoginGate',
  args: { open: true, onClose: () => {}, returnTo: '/buy/mortgage' },
};
export default meta;

export const Google: StoryObj<typeof LoginGate> = { args: { googleEnabled: true } };
export const NotConfigured: StoryObj<typeof LoginGate> = { args: { googleEnabled: false } };
export const Failed: StoryObj<typeof LoginGate> = { args: { googleEnabled: true, failed: true } };
