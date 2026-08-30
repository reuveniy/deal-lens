import { BANKS } from '@deallens/shared';
import type { Meta, StoryObj } from '@storybook/react';
import { mockFetch } from '../stories/fixtures';
import { SendToBanksModal } from './SendToBanksModal';

const meta: Meta<typeof SendToBanksModal> = {
  component: SendToBanksModal,
  title: 'Buy/SendToBanksModal',
  decorators: [
    (Story) => {
      mockFetch({
        '/api/banks': { banks: BANKS },
        '/api/mortgage/delegation': {
          platformConfigured: true,
          userGranted: false,
          senderAddress: 'sender@gmail.com',
        },
      });
      return <Story />;
    },
  ],
};
export default meta;
export const Open: StoryObj<typeof SendToBanksModal> = {
  args: { open: true, budget: 1851000, onClose: () => {} },
};
