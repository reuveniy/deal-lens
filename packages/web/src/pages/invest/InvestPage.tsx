import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router-dom';

interface FeatureCard {
  key: string;
  to?: string;
  soon?: boolean;
}

const FEATURES: FeatureCard[] = [
  { key: 'flipScreener', to: '/invest/screener' },
  { key: 'equityRadar', to: '/invest/equity' },
  { key: 'portfolio', soon: true },
];

export function InvestPage() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-12">
      <section className="flex flex-col gap-4">
        <span className="w-fit rounded-full bg-primary-tint px-3 py-1 text-[13px] font-semibold text-primary-strong">
          {t('invest.hero.badge')}
        </span>
        <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">
          {t('invest.hero.title')}
        </h1>
        <p className="max-w-2xl text-[17px] leading-relaxed text-muted">
          {t('invest.hero.subtitle')}
        </p>
        <RouterLink
          to="/invest/screener"
          className="w-fit rounded-xl bg-primary px-6 py-3 font-semibold text-white hover:bg-primary-strong"
        >
          {t('invest.hero.cta')}
        </RouterLink>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {FEATURES.map((f) => (
          <FeatureCardView key={f.key} feature={f} />
        ))}
      </section>

      <p className="text-[12.5px] text-faint">{t('invest.hero.disclaimer')}</p>
    </div>
  );
}

function FeatureCardView({ feature }: { feature: FeatureCard }) {
  const { t } = useTranslation();
  const body = (
    <div className="flex h-full flex-col gap-2 rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-[17px] font-semibold">
          {t(`invest.features.${feature.key}.title`)}
        </h2>
        {feature.soon ? (
          <span className="rounded-full bg-line-soft px-2 py-0.5 text-[10px] text-faint">
            {t('invest.comingSoon')}
          </span>
        ) : null}
      </div>
      <p className="text-[14px] leading-relaxed text-muted">
        {t(`invest.features.${feature.key}.body`)}
      </p>
      {feature.to ? (
        <span className="mt-auto pt-1 text-[13.5px] font-semibold text-primary">
          {t('invest.features.open')} ←
        </span>
      ) : null}
    </div>
  );
  return feature.to ? (
    <RouterLink to={feature.to} className="block">
      {body}
    </RouterLink>
  ) : (
    body
  );
}
