import type { Decorator, Preview } from '@storybook/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../src/i18n';
import '../src/styles.css';

// Every story renders in RTL (the product's native condition) and LTR, so RTL
// breakage is caught at the component level (spec §8).
const heI18n = i18n.cloneInstance({ lng: 'he' });
const enI18n = i18n.cloneInstance({ lng: 'en' });

// Each pane renders in its own language: Hebrew/RTL (the product's native
// condition) and English/LTR.
const withDirections: Decorator = (Story) => (
  <div
    style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 16, background: '#FAFAF7' }}
  >
    <div dir="rtl" lang="he" style={{ direction: 'rtl' }}>
      <div style={{ fontSize: 11, color: '#8A97A5', marginBottom: 6 }}>RTL · עברית</div>
      <I18nextProvider i18n={heI18n}>
        <Story />
      </I18nextProvider>
    </div>
    <div
      dir="ltr"
      lang="en"
      style={{ direction: 'ltr', borderTop: '1px dashed #E7E5DF', paddingTop: 16, marginTop: 16 }}
    >
      <div style={{ fontSize: 11, color: '#8A97A5', marginBottom: 6 }}>LTR · English</div>
      <I18nextProvider i18n={enI18n}>
        <Story />
      </I18nextProvider>
    </div>
  </div>
);

// Provide the query + router context every component/page may need.
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const withProviders: Decorator = (Story) => (
  <QueryClientProvider client={queryClient}>
    <MemoryRouter>
      <Story />
    </MemoryRouter>
  </QueryClientProvider>
);

const preview: Preview = {
  decorators: [withDirections, withProviders],
};

export default preview;
