import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cities, citiesHe } from '../stories/fixtures';
import { seedByLocale } from '../stories/localeData';
import { CitySelect } from './CitySelect';

const meta: Meta<typeof CitySelect> = {
  component: CitySelect,
  title: 'Components/CitySelect',
  // RTL pane -> Hebrew city labels + Hebrew "any" option; LTR pane -> Latin.
  decorators: [seedByLocale([[['cities'], citiesHe]], [[['cities'], cities]])],
};
export default meta;

export const Default: StoryObj<typeof CitySelect> = {
  render: () => {
    const [v, setV] = useState('');
    const { i18n } = useTranslation();
    return (
      <CitySelect
        value={v}
        onChange={setV}
        anyLabel={i18n.language === 'en' ? 'Any city' : 'כל עיר'}
      />
    );
  },
};
