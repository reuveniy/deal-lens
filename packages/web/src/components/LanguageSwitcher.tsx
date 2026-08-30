import { useTranslation } from 'react-i18next';
import { setLocale } from '../i18n';

const LOCALES: { code: 'he' | 'en'; key: string }[] = [
  { code: 'he', key: 'lang.he' },
  { code: 'en', key: 'lang.en' },
];

/** Header language toggle — flips <html dir> and persists (spec §8). */
export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  return (
    <div
      className="flex items-center gap-0.5 rounded-lg border border-line p-0.5"
      aria-label={t('lang.label')}
    >
      {LOCALES.map(({ code, key }) => (
        <button
          key={code}
          type="button"
          onClick={() => setLocale(code)}
          className={`rounded-md px-2.5 py-1 text-[12.5px] font-medium ${
            i18n.language === code ? 'bg-ink text-white' : 'text-muted hover:text-ink'
          }`}
        >
          {t(key)}
        </button>
      ))}
    </div>
  );
}
