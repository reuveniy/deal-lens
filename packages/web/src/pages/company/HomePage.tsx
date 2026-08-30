import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { StatTile } from '../../components/StatTile';

const PERSONAS: { key: string; to: string }[] = [
  { key: 'buyers', to: '/buy' },
  { key: 'sellers', to: '/sell' },
  { key: 'brokers', to: '/brokers' },
  { key: 'yazamim', to: '/invest' },
  { key: 'advisors', to: '/advisors' },
];

export function HomePage() {
  const { t, i18n } = useTranslation();
  const pulse = useQuery({ queryKey: ['pulse'], queryFn: api.pulse, staleTime: 5 * 60_000 });

  const nf = new Intl.NumberFormat(i18n.language === 'he' ? 'he-IL' : 'en-US');
  const refresh = pulse.data
    ? new Intl.DateTimeFormat(i18n.language === 'he' ? 'he-IL' : 'en-US', {
        dateStyle: 'medium',
      }).format(new Date(pulse.data.lastRefresh))
    : null;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-14 px-6 py-12">
      {/* hero */}
      <section className="flex flex-col items-center gap-5 text-center">
        <h1 className="max-w-3xl font-display text-3xl font-bold leading-tight text-ink sm:text-4xl">
          {t('company.home.heroTitle')}
        </h1>
        <p className="max-w-2xl text-[16px] leading-relaxed text-muted">
          {t('company.home.heroBody')}
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          <Link
            to="/buy"
            className="rounded-xl bg-primary px-6 py-3 font-semibold text-white hover:bg-primary-strong"
          >
            {t('company.cta.search')}
          </Link>
          <Link
            to="/sell"
            className="rounded-xl border border-line bg-surface px-6 py-3 font-semibold text-ink hover:border-primary"
          >
            {t('company.cta.valuation')}
          </Link>
        </div>
      </section>

      {/* live market pulse — real numbers from the store */}
      <section aria-label={t('company.home.pulse.title')}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatTile
            label={t('company.home.pulse.deals')}
            value={pulse.data ? nf.format(pulse.data.deals) : '…'}
          />
          <StatTile
            label={t('company.home.pulse.cities')}
            value={pulse.data ? nf.format(pulse.data.cities) : '…'}
          />
          <StatTile label={t('company.home.pulse.updated')} value={refresh ?? '…'} />
        </div>
      </section>

      {/* persona cards */}
      <section className="flex flex-col gap-5">
        <h2 className="font-display text-2xl font-semibold">{t('company.home.personasTitle')}</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PERSONAS.map((p) => (
            <Link
              key={p.key}
              to={p.to}
              className="group flex flex-col gap-2 rounded-2xl border border-line bg-surface p-5 shadow-sm hover:border-primary"
            >
              <span className="font-display text-lg font-semibold text-ink">
                {t(`company.home.personas.${p.key}.title`)}
              </span>
              <span className="text-[14px] leading-relaxed text-muted">
                {t(`company.home.personas.${p.key}.body`)}
              </span>
              <span className="mt-1 text-[13.5px] font-semibold text-primary group-hover:text-primary-strong">
                {t(`company.home.personas.${p.key}.cta`)} →
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* trust / grounded-answers promise */}
      <section className="rounded-2xl border border-primary-soft bg-primary-tint px-6 py-8">
        <h2 className="font-display text-2xl font-semibold text-ink">
          {t('company.home.trust.title')}
        </h2>
        <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-muted">
          {t('company.home.trust.body')}
        </p>
      </section>
    </div>
  );
}
