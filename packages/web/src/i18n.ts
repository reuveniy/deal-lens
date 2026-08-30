import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import he from './locales/he.json';

// `he` is the only locale shipped in Phase 1; the other six join as locale
// files without code changes (spec §8 i18n).
export const resources = { he: { translation: he }, en: { translation: en } } as const;

let stored: string | null = null;
try {
  stored = localStorage.getItem('dl_lang');
} catch {
  // storage blocked — default to Hebrew
}

i18n.use(initReactI18next).init({
  resources,
  lng: stored ?? 'he',
  fallbackLng: 'he',
  interpolation: { escapeValue: false },
});

/** Apply <html dir/lang> and persist. */
export function setLocale(lng: 'he' | 'en'): void {
  i18n.changeLanguage(lng);
  document.documentElement.lang = lng;
  document.documentElement.dir = lng === 'he' ? 'rtl' : 'ltr';
  try {
    localStorage.setItem('dl_lang', lng);
  } catch {
    // ignore
  }
}

// apply the initial direction on load
if (typeof document !== 'undefined') {
  document.documentElement.lang = i18n.language;
  document.documentElement.dir = i18n.language === 'he' ? 'rtl' : 'ltr';
}

export default i18n;
