import i18n from '../i18n';

const SUPPORTED = ['he', 'en'];

/**
 * Detect the UI locale a free-text input is written in. We only support he/en,
 * so this is a coarse script check: any Hebrew letter → 'he'; else any Latin
 * letter → 'en'; otherwise null (digits/punctuation only — leave the UI as is).
 */
export function detectLocale(text: string): 'he' | 'en' | null {
  if (/[֐-׿]/.test(text)) return 'he';
  if (/[A-Za-z]/.test(text)) return 'en';
  return null;
}

/**
 * Switch the UI language to match a free-text query's language when we support
 * it and it differs from the current one. Call this on submit BEFORE firing the
 * request, so the API response (which reads i18n.language via ?locale) comes
 * back in the detected language too.
 */
export function autoSetLocaleFromText(text: string): void {
  const detected = detectLocale(text);
  if (detected && SUPPORTED.includes(detected) && i18n.language !== detected) {
    void i18n.changeLanguage(detected);
  }
}
