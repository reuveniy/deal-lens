import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

interface Feature {
  key: string;
  to: string;
}
interface Persona {
  key: string;
  features: Feature[];
}

// Feature groups per persona. Only the built ones carry routes; the other
// personas are present (per the spec's top bar) but marked coming-soon.
const PERSONAS: Persona[] = [
  {
    key: 'buyers',
    features: [
      { key: 'buyHome', to: '/buy' },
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
      { key: 'duel', to: '/buy/duel' },
    ],
  },
  {
    key: 'sellers',
    features: [
      { key: 'sellHome', to: '/sell' },
      { key: 'pricing', to: '/sell/pricing' },
      { key: 'retrospective', to: '/sell/retrospective' },
      { key: 'renovation', to: '/sell/renovation' },
    ],
  },
  {
    key: 'brokers',
    features: [
      { key: 'brokersHome', to: '/brokers' },
      { key: 'comps', to: '/brokers/comps' },
      { key: 'listing', to: '/brokers/listing' },
    ],
  },
  {
    key: 'yazamim',
    features: [
      { key: 'invest', to: '/invest' },
      { key: 'flipScreener', to: '/invest/screener' },
      { key: 'equityRadar', to: '/invest/equity' },
    ],
  },
  {
    key: 'advisors',
    features: [
      { key: 'advisorsHome', to: '/advisors' },
      { key: 'workbench', to: '/advisors/workbench' },
      { key: 'refinance', to: '/advisors/refinance' },
    ],
  },
];

export function PersonaNav() {
  const { t, i18n } = useTranslation();
  const dir = i18n.dir();
  return (
    <nav className="flex flex-wrap items-center gap-1">
      {PERSONAS.map((p) => {
        const enabled = p.features.length > 0;
        return (
          <DropdownMenu.Root key={p.key} dir={dir}>
            <DropdownMenu.Trigger asChild disabled={!enabled}>
              <button
                type="button"
                className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[14.5px] font-medium ${
                  enabled ? 'text-ink hover:bg-line-soft' : 'cursor-default text-faint'
                }`}
              >
                {t(`nav.personas.${p.key}`)}
                {enabled ? (
                  <svg
                    width="10"
                    height="10"
                    viewBox="0 0 12 12"
                    aria-hidden
                    className="opacity-60"
                  >
                    <path
                      d="M3 4.5 6 8l3-3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                  </svg>
                ) : (
                  <span className="rounded-full bg-line-soft px-1.5 py-0.5 text-[9px] text-faint">
                    {t('nav.comingSoon')}
                  </span>
                )}
              </button>
            </DropdownMenu.Trigger>
            {enabled ? (
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="start"
                  sideOffset={4}
                  className="z-50 min-w-44 rounded-xl border border-line bg-surface p-1 shadow-lg"
                >
                  {p.features.map((f) => (
                    <DropdownMenu.Item key={f.key} asChild>
                      <Link
                        to={f.to}
                        className="block rounded-lg px-3 py-2 text-[14px] text-ink outline-none hover:bg-primary-tint focus:bg-primary-tint"
                      >
                        {t(`nav.features.${f.key}`)}
                      </Link>
                    </DropdownMenu.Item>
                  ))}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            ) : null}
          </DropdownMenu.Root>
        );
      })}
    </nav>
  );
}

/**
 * Stacked, always-expanded rendering of the persona nav for the mobile drawer —
 * touch dropdowns don't belong inside an already-open menu, so each persona is a
 * labelled group of full-width feature links. `onNavigate` closes the drawer.
 */
export function PersonaNavMobile({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation();
  return (
    <nav className="flex flex-col gap-4" aria-label={t('nav.menu')}>
      {PERSONAS.map((p) => (
        <div key={p.key} className="flex flex-col gap-1">
          <div className="px-1 text-[12px] font-semibold uppercase tracking-wide text-faint">
            {t(`nav.personas.${p.key}`)}
          </div>
          {p.features.map((f) => (
            <Link
              key={f.key}
              to={f.to}
              onClick={onNavigate}
              className="block rounded-lg px-3 py-2.5 text-[15px] text-ink hover:bg-primary-tint"
            >
              {t(`nav.features.${f.key}`)}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}
