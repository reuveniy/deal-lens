import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

/** Site footer: company + legal links, data-sources credit, © year (spec §4). */
export function Footer() {
  const { t } = useTranslation();
  const year = new Date().getFullYear();

  const company: { to: string; key: string }[] = [
    { to: '/products', key: 'company.footer.product' },
    { to: '/about', key: 'company.footer.about' },
    { to: '/contact', key: 'company.footer.contact' },
  ];
  const legal: { to: string; key: string }[] = [
    { to: '/legal/terms', key: 'company.footer.terms' },
    { to: '/legal/privacy', key: 'company.footer.privacy' },
    { to: '/legal/accessibility', key: 'company.footer.accessibility' },
    { to: '/legal/data-sources', key: 'company.footer.dataSources' },
  ];

  return (
    <footer className="mt-16 border-t border-line bg-surface">
      <div className="mx-auto flex max-w-5xl flex-col gap-8 px-6 py-10">
        <div className="flex flex-col gap-8 sm:flex-row sm:justify-between">
          <div className="max-w-xs">
            <div className="flex items-center gap-2">
              <svg width="20" height="20" viewBox="0 0 28 28" aria-hidden>
                <rect x="2" y="2" width="11" height="11" rx="2" fill="#0E9A6C" />
                <rect x="15" y="2" width="11" height="11" rx="2" fill="#BFE5D5" />
                <rect x="2" y="15" width="11" height="11" rx="2" fill="#BFE5D5" />
                <rect x="15" y="15" width="11" height="11" rx="2" fill="#1B2A41" />
              </svg>
              <span className="font-display text-base font-bold">{t('brand')}</span>
            </div>
            <p className="mt-2 text-[13px] text-muted">{t('company.footer.tagline')}</p>
          </div>

          <nav className="flex gap-12">
            <div className="flex flex-col gap-2">
              <div className="text-[12px] font-semibold text-faint">
                {t('company.footer.companyCol')}
              </div>
              {company.map((l) => (
                <Link key={l.to} to={l.to} className="text-[13.5px] text-muted hover:text-ink">
                  {t(l.key)}
                </Link>
              ))}
            </div>
            <div className="flex flex-col gap-2">
              <div className="text-[12px] font-semibold text-faint">
                {t('company.footer.legalCol')}
              </div>
              {legal.map((l) => (
                <Link key={l.to} to={l.to} className="text-[13.5px] text-muted hover:text-ink">
                  {t(l.key)}
                </Link>
              ))}
            </div>
          </nav>
        </div>

        <p className="text-[12px] leading-relaxed text-faint">{t('company.footer.dataCredit')}</p>
        <div className="text-[12px] text-faint">{t('company.footer.copyright', { year })}</div>
      </div>
    </footer>
  );
}
