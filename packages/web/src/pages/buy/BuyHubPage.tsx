import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

// Every buyer tool, in menu order — each card links to its route and reuses the
// same nav label so the hub and the dropdown never drift apart.
const TOOLS: { key: string; to: string }[] = [
  { key: 'ask', to: '/buy/ask' },
  { key: 'search', to: '/buy/search' },
  { key: 'mortgage', to: '/buy/mortgage' },
  { key: 'fairDeal', to: '/buy/fair-deal' },
  { key: 'negotiation', to: '/buy/negotiation' },
  { key: 'requirements', to: '/buy/requirements' },
  { key: 'tutor', to: '/buy/tutor' },
  { key: 'safeRoom', to: '/buy/safe-room' },
  { key: 'reality', to: '/buy/reality' },
  { key: 'compare', to: '/buy/compare' },
];

/** Buyers persona landing: hero + a card per buyer product. */
export function BuyHubPage() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-10 px-6 py-12">
      <section className="flex flex-col gap-4">
        <span className="w-fit rounded-full bg-primary-tint px-3 py-1 text-[12.5px] font-medium text-primary-strong">
          {t('buyhub.badge')}
        </span>
        <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">
          {t('buyhub.title')}
        </h1>
        <p className="max-w-2xl text-[17px] leading-relaxed text-muted">{t('buyhub.subtitle')}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/buy/ask" className="rounded-xl bg-primary px-6 py-3 font-semibold text-white">
            {t('buyhub.cta')}
          </Link>
          <span className="text-[13px] text-faint">{t('buyhub.ctaNote')}</span>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TOOLS.map((tool) => (
          <Link
            key={tool.key}
            to={tool.to}
            className="flex flex-col gap-1.5 rounded-2xl border border-line bg-surface p-5 transition hover:border-primary-soft"
          >
            <div className="font-display text-[16px] font-semibold">
              {t(`nav.features.${tool.key}`)}
            </div>
            <p className="text-[13.5px] leading-relaxed text-muted">
              {t(`buyhub.tools.${tool.key}`)}
            </p>
          </Link>
        ))}
      </section>
    </div>
  );
}
