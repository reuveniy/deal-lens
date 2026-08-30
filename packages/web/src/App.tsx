import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AccountMenu } from './components/AccountMenu';
import { Footer } from './components/Footer';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { PersonaNav, PersonaNavMobile } from './components/PersonaNav';
import { AdminPage } from './pages/admin/AdminPage';
import { AdvisorsPage } from './pages/advisors/AdvisorsPage';
import { RefinancePage } from './pages/advisors/RefinancePage';
import { WorkbenchPage } from './pages/advisors/WorkbenchPage';
import { BrokerCompsPage } from './pages/brokers/BrokerCompsPage';
import { BrokersPage } from './pages/brokers/BrokersPage';
import { ListingPage } from './pages/brokers/ListingPage';
import { BuyHubPage } from './pages/buy/BuyHubPage';
import { BuyPage } from './pages/buy/BuyPage';
import { ComparePage } from './pages/buy/ComparePage';
import { DealDuelPage } from './pages/buy/DealDuelPage';
import { FairDealPage } from './pages/buy/FairDealPage';
import { MortgagePage } from './pages/buy/MortgagePage';
import { NegotiationPage } from './pages/buy/NegotiationPage';
import { OnePagerPage } from './pages/buy/OnePagerPage';
import { RealityPage } from './pages/buy/RealityPage';
import { RequirementsPage } from './pages/buy/RequirementsPage';
import { SafeRoomPage } from './pages/buy/SafeRoomPage';
import { SearchPage } from './pages/buy/SearchPage';
import { TutorPage } from './pages/buy/TutorPage';
import { AboutPage } from './pages/company/AboutPage';
import { ContactPage } from './pages/company/ContactPage';
import { HomePage } from './pages/company/HomePage';
import { LegalPage } from './pages/company/LegalPage';
import { ProductsPage } from './pages/company/ProductsPage';
import { EquityRadarPage } from './pages/invest/EquityRadarPage';
import { FlipScreenerPage } from './pages/invest/FlipScreenerPage';
import { InvestPage } from './pages/invest/InvestPage';
import { PricingPage } from './pages/sell/PricingPage';
import { RenovationPage } from './pages/sell/RenovationPage';
import { RetrospectivePage } from './pages/sell/RetrospectivePage';
import { SellPage } from './pages/sell/SellPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 5000 },
  },
});

const COMPANY_LINKS = [
  { to: '/products', key: 'company.footer.product' },
  { to: '/about', key: 'company.footer.about' },
  { to: '/contact', key: 'company.footer.contact' },
];

function Header() {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const close = () => setMenuOpen(false);
  return (
    <header className="border-b border-line bg-surface">
      <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
        <Link to="/" onClick={close} className="flex shrink-0 items-center gap-2">
          <svg width="24" height="24" viewBox="0 0 28 28" aria-hidden>
            <rect x="2" y="2" width="11" height="11" rx="2" fill="#0E9A6C" />
            <rect x="15" y="2" width="11" height="11" rx="2" fill="#BFE5D5" />
            <rect x="2" y="15" width="11" height="11" rx="2" fill="#BFE5D5" />
            <rect x="15" y="15" width="11" height="11" rx="2" fill="#1B2A41" />
          </svg>
          <span className="font-display text-lg font-bold">{t('brand')}</span>
        </Link>
        {/* Full inline nav — desktop only; collapses into the drawer below lg. */}
        <div className="hidden items-center gap-3 lg:flex">
          <PersonaNav />
          <nav className="ms-3 flex items-center gap-1">
            {COMPANY_LINKS.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                className="rounded-md px-2.5 py-1.5 text-[14.5px] font-medium text-muted hover:bg-line-soft hover:text-ink"
              >
                {t(l.key)}
              </Link>
            ))}
          </nav>
        </div>
        <div className="ms-auto flex items-center gap-2 sm:gap-3">
          <LanguageSwitcher />
          <div className="hidden lg:block">
            <AccountMenu />
          </div>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? t('nav.closeMenu') : t('nav.menu')}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line text-ink hover:bg-line-soft lg:hidden"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
              {menuOpen ? (
                <path
                  d="M6 6l12 12M18 6L6 18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              ) : (
                <path
                  d="M4 7h16M4 12h16M4 17h16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              )}
            </svg>
          </button>
        </div>
      </div>
      {/* Mobile drawer: persona sections, company links, account — below lg only. */}
      {menuOpen ? (
        <div className="max-h-[calc(100vh-3.5rem)] overflow-y-auto border-t border-line-soft px-4 py-4 lg:hidden">
          <PersonaNavMobile onNavigate={close} />
          <nav className="mt-4 flex flex-col gap-1 border-t border-line-soft pt-4">
            {COMPANY_LINKS.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                onClick={close}
                className="block rounded-lg px-3 py-2.5 text-[15px] font-medium text-muted hover:bg-line-soft hover:text-ink"
              >
                {t(l.key)}
              </Link>
            ))}
          </nav>
          <div className="mt-4 border-t border-line-soft pt-4">
            <AccountMenu />
          </div>
        </div>
      ) : null}
    </header>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Header />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/legal/:kind" element={<LegalPage />} />
          <Route path="/buy" element={<BuyHubPage />} />
          <Route path="/buy/ask" element={<BuyPage />} />
          <Route path="/buy/city/:city" element={<OnePagerPage />} />
          <Route path="/buy/mortgage" element={<MortgagePage />} />
          <Route path="/buy/fair-deal" element={<FairDealPage />} />
          <Route path="/buy/negotiation" element={<NegotiationPage />} />
          <Route path="/buy/compare" element={<ComparePage />} />
          <Route path="/buy/duel" element={<DealDuelPage />} />
          <Route path="/buy/reality" element={<RealityPage />} />
          <Route path="/buy/tutor" element={<TutorPage />} />
          <Route path="/buy/requirements" element={<RequirementsPage />} />
          <Route path="/buy/safe-room" element={<SafeRoomPage />} />
          <Route path="/buy/search" element={<SearchPage />} />
          <Route path="/advisors" element={<AdvisorsPage />} />
          <Route path="/advisors/workbench" element={<WorkbenchPage />} />
          <Route path="/advisors/refinance" element={<RefinancePage />} />
          <Route path="/sell" element={<SellPage />} />
          <Route path="/sell/pricing" element={<PricingPage />} />
          <Route path="/sell/retrospective" element={<RetrospectivePage />} />
          <Route path="/sell/renovation" element={<RenovationPage />} />
          <Route path="/brokers" element={<BrokersPage />} />
          <Route path="/brokers/comps" element={<BrokerCompsPage />} />
          <Route path="/brokers/listing" element={<ListingPage />} />
          <Route path="/invest" element={<InvestPage />} />
          <Route path="/invest/screener" element={<FlipScreenerPage />} />
          <Route path="/invest/equity" element={<EquityRadarPage />} />
          <Route path="/admin" element={<AdminPage />} />
        </Routes>
        <Footer />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
