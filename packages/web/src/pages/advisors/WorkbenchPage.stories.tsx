import type { Meta, StoryObj } from '@storybook/react';
import {
  cities,
  citiesHe,
  meLoggedIn,
  mockFetch,
  workbench,
  workbenchEn,
} from '../../stories/fixtures';
import { seedByLocale } from '../../stories/localeData';
import { WorkbenchPage } from './WorkbenchPage';

// The advisor's saved roster (localized by the server per `?locale=`): the RTL
// pane hydrates Hebrew-labelled clients, the LTR pane English-labelled ones.
const savedClientsHe = {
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
const savedClientsEn = {
  clients: [{ ...savedClientsHe.clients[0], label: 'The Cohen family', city: 'Holon' }],
};

const meta: Meta<typeof WorkbenchPage> = {
  component: WorkbenchPage,
  title: 'Advisors/Pages/WorkbenchPage',
};
export default meta;

export const SignedIn: StoryObj<typeof WorkbenchPage> = {
  decorators: [
    // The visible roster comes from the ['me']/['advisor-clients']/['cities']
    // queries plus an auto-fired compute mutation. Seed the queries per pane...
    seedByLocale(
      [
        [['me'], meLoggedIn],
        [['advisor-clients'], savedClientsHe],
        [['cities'], citiesHe],
      ],
      [
        [['me'], meLoggedIn],
        [['advisor-clients'], savedClientsEn],
        [['cities'], cities],
      ],
    ),
    // ...and answer the compute POST in the language of its request body (each
    // pane posts its own seeded roster, so the bodies differ by language).
    (Story) => {
      mockFetch({
        '/api/advisors/workbench': (_url: string, init?: RequestInit) => {
          const parsed = init?.body ? JSON.parse(String(init.body)) : {};
          const firstLabel = parsed?.clients?.[0]?.label ?? '';
          const isHebrew = /[֐-׿]/.test(firstLabel);
          return isHebrew ? workbench : workbenchEn;
        },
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
