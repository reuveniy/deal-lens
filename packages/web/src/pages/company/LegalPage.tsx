import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';

export type LegalKind = 'terms' | 'privacy' | 'accessibility' | 'data-sources';

const KEY: Record<LegalKind, string> = {
  terms: 'terms',
  privacy: 'privacy',
  accessibility: 'accessibility',
  'data-sources': 'dataSources',
};

/** Simple legal content pages (terms / privacy / accessibility / data sources). */
export function LegalPage({ kind }: { kind?: LegalKind }) {
  const { t } = useTranslation();
  const params = useParams();
  const resolved: LegalKind = kind ?? ((params.kind as LegalKind) || 'terms');
  const base = `company.legal.${KEY[resolved]}`;

  // terms uses `clauses`, privacy/accessibility use `points`, data-sources uses `body`.
  const listKey = resolved === 'terms' ? 'clauses' : 'points';
  const list =
    resolved === 'data-sources'
      ? null
      : (t(`${base}.${listKey}`, { returnObjects: true }) as string[]);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-12">
      <h1 className="font-display text-3xl font-bold text-ink">{t(`${base}.title`)}</h1>

      {list ? (
        <ul className="flex flex-col gap-3">
          {list.map((line) => (
            <li
              key={line}
              className="flex gap-2 text-[15px] leading-relaxed text-muted before:text-primary before:content-['—']"
            >
              <span>{line}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[15px] leading-relaxed text-muted">{t(`${base}.body`)}</p>
      )}

      <Link to="/" className="text-[14px] font-semibold text-primary hover:text-primary-strong">
        ← {t('company.legal.backHome')}
      </Link>
    </div>
  );
}
