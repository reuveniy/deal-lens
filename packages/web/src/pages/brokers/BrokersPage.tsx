import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export function BrokersPage() {
  const { t } = useTranslation();
  const features = [
    t('brokers.landing.feature1'),
    t('brokers.landing.feature2'),
    t('brokers.landing.feature3'),
  ];
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 px-6 py-12">
      <section className="flex flex-col gap-4">
        <span className="w-fit rounded-full bg-primary-tint px-3 py-1 text-[12.5px] font-semibold text-primary-strong">
          {t('nav.personas.brokers')}
        </span>
        <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">
          {t('brokers.landing.title')}
        </h1>
        <p className="text-[17px] leading-relaxed text-muted">{t('brokers.landing.subtitle')}</p>
        <div>
          <Link
            to="/brokers/comps"
            className="inline-block rounded-xl bg-primary px-6 py-3 font-semibold text-white"
          >
            {t('brokers.landing.cta')}
          </Link>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-6">
        <h2 className="mb-4 font-display text-xl font-semibold">
          {t('brokers.landing.compsCardTitle')}
        </h2>
        <ul className="flex flex-col gap-2.5">
          {features.map((f) => (
            <li key={f} className="flex items-start gap-2 text-[15px] leading-relaxed">
              <span className="mt-1.5 text-primary">•</span>
              <span>{f}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[12.5px] text-faint">{t('brokers.landing.grounded')}</p>
      </section>
    </div>
  );
}
