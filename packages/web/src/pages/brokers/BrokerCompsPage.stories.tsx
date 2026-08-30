import type { Meta, StoryObj } from '@storybook/react';
import {
  brokerComps,
  brokerCompsFallback,
  brokerCompsThin,
  dealSchoolsNotLocated,
  mockFetch,
} from '../../stories/fixtures';
import { BrokerCompsPage } from './BrokerCompsPage';

const meta: Meta<typeof BrokerCompsPage> = {
  component: BrokerCompsPage,
  title: 'Brokers/Pages/BrokerCompsPage',
};
export default meta;
type Story = StoryObj<typeof BrokerCompsPage>;

// The comps table lets a row expand nearest-schools; stub it so stories are self-contained.
const schools = { '/schools': dealSchoolsNotLocated };

export const Default: Story = {
  decorators: [
    (Story) => {
      mockFetch({ '/api/brokers/comps': brokerComps, ...schools });
      return <Story />;
    },
  ],
};

export const LimitedMode: Story = {
  decorators: [
    (Story) => {
      mockFetch({ '/api/brokers/comps': brokerCompsFallback, ...schools });
      return <Story />;
    },
  ],
};

export const NotEnoughComps: Story = {
  decorators: [
    (Story) => {
      mockFetch({ '/api/brokers/comps': brokerCompsThin, ...schools });
      return <Story />;
    },
  ],
};
