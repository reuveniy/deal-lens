import type { Meta, StoryObj } from '@storybook/react';
import { LoginGate } from './LoginGate';

const meta: Meta<typeof LoginGate> = {
  component: LoginGate,
  title: 'Auth/LoginGate',
  args: {
    open: true,
    onClose: () => {},
    returnTo: '/buy/mortgage',
    onDevLogin: () => {},
  },
};
export default meta;

export const Google: StoryObj<typeof LoginGate> = {
  args: { googleEnabled: true, devLoginEnabled: false },
};
export const DevFallback: StoryObj<typeof LoginGate> = {
  args: { googleEnabled: false, devLoginEnabled: true },
};
export const NotConfigured: StoryObj<typeof LoginGate> = {
  args: { googleEnabled: false, devLoginEnabled: false },
};
export const Failed: StoryObj<typeof LoginGate> = {
  args: { googleEnabled: true, devLoginEnabled: false, failed: true },
};
