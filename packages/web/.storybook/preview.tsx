import type { Decorator, Preview } from '@storybook/react';
import React from 'react';
import '../src/i18n';
import '../src/styles.css';

// Every story renders in RTL and LTR side by side — RTL breakage is caught at
// the component level (spec §8: stories rendered RTL + LTR).
const withDirections: Decorator = (Story) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 24, padding: 16 }}>
    <div dir="rtl" lang="he">
      <Story />
    </div>
    <div dir="ltr" lang="en" style={{ borderTop: '1px dashed #E7E5DF', paddingTop: 24 }}>
      <Story />
    </div>
  </div>
);

const preview: Preview = {
  decorators: [withDirections],
};

export default preview;
