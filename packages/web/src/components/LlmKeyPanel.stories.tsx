import type { Meta, StoryObj } from '@storybook/react';
import { LlmKeyPanel } from './LlmKeyPanel';

const meta: Meta<typeof LlmKeyPanel> = {
  component: LlmKeyPanel,
  title: 'Admin/LlmKeyPanel',
  args: { onRotate: async () => 'ok' },
};
export default meta;
type Story = StoryObj<typeof LlmKeyPanel>;

export const ApiKey: Story = {
  args: {
    status: {
      provider: 'anthropic',
      keyLast4: '8f2k',
      validatedAt: '2026-08-30T09:14:00Z',
      valid: true,
      keyKind: 'api-key',
      workspaceId: null,
    },
  },
};
export const Subscription: Story = {
  args: {
    status: {
      provider: 'anthropic',
      keyLast4: 'oat9',
      validatedAt: '2026-08-30T09:14:00Z',
      valid: true,
      keyKind: 'subscription',
      workspaceId: null,
    },
  },
};
export const NoKey: Story = {
  args: {
    status: {
      provider: null,
      keyLast4: null,
      validatedAt: null,
      valid: null,
      keyKind: null,
      workspaceId: null,
    },
  },
};
