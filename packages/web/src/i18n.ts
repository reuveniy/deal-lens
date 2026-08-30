import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import he from './locales/he.json';

// `he` is the only locale shipped in Phase 1; the other six join as locale
// files without code changes (spec §8 i18n).
export const resources = { he: { translation: he } } as const;

i18n.use(initReactI18next).init({
  resources,
  lng: 'he',
  fallbackLng: 'he',
  interpolation: { escapeValue: false },
});

export default i18n;
