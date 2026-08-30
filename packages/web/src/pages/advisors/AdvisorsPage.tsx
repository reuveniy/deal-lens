import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

/** Mortgage-advisors landing: persona hero + CTA into the workbench (#24). */
export function AdvisorsPage() {
  const { t } = useTranslation();
  const bullets = [
    t('advisors.landing.bullet1'),
    t('advisors.landing.bullet2'),
    t('advisors.landing.bullet3'),
  ];
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-12">
      <section className="flex flex-col gap-4">
        <span className="w-fit rounded-full bg-primary-tint px-3 py-1 text-[12.5px] font-semibold text-primary-strong">
          {t('advisors.landing.eyebrow')}
        </span>
        <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">
          {t('advisors.landing.title')}
        </h1>
        <p className="max-w-2xl text-[17px] text-muted">{t('advisors.landing.subtitle')}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/advisors/workbench"
            className="rounded-xl bg-primary px-6 py-3 font-semibold text-white"
          >
            {t('advisors.landing.cta')}
          </Link>
          <span className="text-[13px] text-faint">{t('advisors.landing.ctaNote')}</span>
        </div>
      </section>

      <section className="grid gap-3 md:grid-cols-3">
        {bullets.map((b) => (
          <div key={b} className="rounded-2xl border border-line bg-surface p-4">
            <p className="text-[14.5px] text-ink">{b}</p>
          </div>
        ))}
      </section>

      <p className="text-[12.5px] text-faint">{t('advisors.landing.grounding')}</p>
    </div>
  );
}
