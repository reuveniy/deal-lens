import type { Meta, StoryObj } from '@storybook/react';
import { cities, meLoggedIn, mockFetch, workbench } from '../../stories/fixtures';
import { WorkbenchPage } from './WorkbenchPage';

const savedClients = {
  clients: [
    {
      id: 'seed-1',
      label: 'משפחת כהן',
      netMonthlyIncome: 22000,
      cashOnHand: 700000,
      buyerType: 'single',
      city: 'חולון',
      annualRatePct: 5,
      termYears: 25,
    },
  ],
};

const meta: Meta<typeof WorkbenchPage> = {
  component: WorkbenchPage,
  title: 'Advisors/Pages/WorkbenchPage',
};
export default meta;

export const SignedIn: StoryObj<typeof WorkbenchPage> = {
  decorators: [
    (Story) => {
      mockFetch({
        '/api/auth/me': meLoggedIn,
        '/api/advisors/clients': savedClients,
        '/api/cities': cities,
        '/api/advisors/workbench': workbench,
      });
      return <Story />;
    },
  ],
};

export const SignedOut: StoryObj<typeof WorkbenchPage> = {
  decorators: [
    (Story) => {
      mockFetch({
        '/api/auth/me': {
          email: null,
          isAdmin: false,
          googleEnabled: true,
          devLoginEnabled: false,
        },
      });
      return <Story />;
    },
  ],
};
