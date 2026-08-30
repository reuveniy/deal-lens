import type { Meta, StoryObj } from '@storybook/react';
import { GoogleSignInButton } from './GoogleSignInButton';

const meta: Meta<typeof GoogleSignInButton> = {
  component: GoogleSignInButton,
  title: 'Auth/GoogleSignInButton',
};
export default meta;
export const Default: StoryObj<typeof GoogleSignInButton> = {
  args: { onClick: () => {} },
};
