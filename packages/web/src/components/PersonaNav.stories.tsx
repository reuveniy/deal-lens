import type { Meta, StoryObj } from '@storybook/react';
import { PersonaNav, PersonaNavMobile } from './PersonaNav';

const meta: Meta<typeof PersonaNav> = { component: PersonaNav, title: 'Nav/PersonaNav' };
export default meta;
export const Default: StoryObj<typeof PersonaNav> = {};

// The stacked variant used inside the mobile header drawer (below `lg`).
export const Mobile: StoryObj<typeof PersonaNavMobile> = {
  render: () => (
    <div style={{ maxWidth: 360 }}>
      <PersonaNavMobile />
    </div>
  ),
  parameters: { viewport: { defaultViewport: 'mobile1' } },
};
