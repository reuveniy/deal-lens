import type { Meta, StoryObj } from '@storybook/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { mockFetch, onePager } from '../../stories/fixtures';
import { OnePagerPage } from './OnePagerPage';

const meta: Meta<typeof OnePagerPage> = {
  component: OnePagerPage,
  title: 'Buy/Pages/OnePagerPage',
  decorators: [
    (Story) => {
      mockFetch({ '/api/onepager/': onePager });
      return (
        <MemoryRouter initialEntries={['/buy/city/תל אביב-יפו']}>
          <Routes>
            <Route path="/buy/city/:city" element={<Story />} />
          </Routes>
        </MemoryRouter>
      );
    },
  ],
};
export default meta;
export const Default: StoryObj<typeof OnePagerPage> = {};
