import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

const VALUE_KEYS = ['estimate', 'band', 'grounded'] as const;

/** Seller persona landing: hero + value proposition + CTA into the pricing tool. */
export function SellPage() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-10 px-6 py-12">
      <section className="flex flex-col gap-4">
        <span className="w-fit rounded-full bg-primary-tint px-3 py-1 text-[12.5px] font-medium text-primary-strong">
          {t('sell.hero.badge')}
        </span>
        <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">
          {t('sell.hero.title')}
        </h1>
        <p className="max-w-2xl text-[17px] leading-relaxed text-muted">
          {t('sell.hero.subtitle')}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/sell/pricing"
            className="rounded-xl bg-primary px-6 py-3 font-semibold text-white"
          >
            {t('sell.hero.cta')}
          </Link>
          <span className="text-[13px] text-faint">{t('sell.hero.ctaNote')}</span>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {VALUE_KEYS.map((k) => (
          <div
            key={k}
            className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-5"
          >
            <div className="font-display text-lg font-semibold">{t(`sell.value.${k}.title`)}</div>
            <p className="text-[14px] leading-relaxed text-muted">{t(`sell.value.${k}.body`)}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
