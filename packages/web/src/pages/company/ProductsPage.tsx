import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

interface SuiteItem {
  name: string;
  desc: string;
}

const SUITES = ['buyers', 'sellers', 'brokers', 'yazamim', 'advisors'] as const;

function Suite({ path }: { path: string }) {
  const { t } = useTranslation();
  const items = t(`${path}.items`, { returnObjects: true }) as SuiteItem[];
  const to = t(`${path}.to`);
  return (
    <section className="rounded-2xl border border-line bg-surface p-6">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-display text-xl font-semibold text-ink">{t(`${path}.title`)}</h2>
        <Link
          to={to}
          className="shrink-0 text-[13.5px] font-semibold text-primary hover:text-primary-strong"
        >
          {t('company.products.cta')} →
        </Link>
      </div>
      <ul className="mt-4 flex flex-col gap-3">
        {items.map((it) => (
          <li key={it.name} className="flex flex-col gap-0.5">
            <span className="text-[15px] font-semibold text-ink">{it.name}</span>
            <span className="text-[14px] leading-relaxed text-muted">{it.desc}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ProductsPage() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-3">
        <h1 className="font-display text-3xl font-bold text-ink">{t('company.products.title')}</h1>
        <p className="max-w-3xl text-[16px] leading-relaxed text-muted">
          {t('company.products.intro')}
        </p>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {SUITES.map((s) => (
          <Suite key={s} path={`company.products.suites.${s}`} />
        ))}
        <Suite path="company.products.data" />
      </div>
    </div>
  );
}
