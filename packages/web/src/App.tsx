import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { Footer } from './components/Footer';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { PersonaNav } from './components/PersonaNav';
import { AdminPage } from './pages/admin/AdminPage';
import { BuyPage } from './pages/buy/BuyPage';
import { ComparePage } from './pages/buy/ComparePage';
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

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 5000 },
  },
});

function Header() {
  const { t } = useTranslation();
  return (
    <header className="flex h-14 items-center gap-3 border-b border-line bg-surface px-6">
      <Link to="/" className="flex items-center gap-2">
        <svg width="24" height="24" viewBox="0 0 28 28" aria-hidden>
          <rect x="2" y="2" width="11" height="11" rx="2" fill="#0E9A6C" />
          <rect x="15" y="2" width="11" height="11" rx="2" fill="#BFE5D5" />
          <rect x="2" y="15" width="11" height="11" rx="2" fill="#BFE5D5" />
          <rect x="15" y="15" width="11" height="11" rx="2" fill="#1B2A41" />
        </svg>
        <span className="font-display text-lg font-bold">{t('brand')}</span>
      </Link>
      <PersonaNav />
      <nav className="ms-3 hidden items-center gap-1 sm:flex">
        {[
          { to: '/products', key: 'company.footer.product' },
          { to: '/about', key: 'company.footer.about' },
          { to: '/contact', key: 'company.footer.contact' },
        ].map((l) => (
          <Link
            key={l.to}
            to={l.to}
            className="rounded-md px-2.5 py-1.5 text-[14.5px] font-medium text-muted hover:bg-line-soft hover:text-ink"
          >
            {t(l.key)}
          </Link>
        ))}
      </nav>
      <div className="ms-auto">
        <LanguageSwitcher />
      </div>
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
          <Route path="/buy" element={<BuyPage />} />
          <Route path="/buy/city/:city" element={<OnePagerPage />} />
          <Route path="/buy/mortgage" element={<MortgagePage />} />
          <Route path="/buy/fair-deal" element={<FairDealPage />} />
          <Route path="/buy/negotiation" element={<NegotiationPage />} />
          <Route path="/buy/compare" element={<ComparePage />} />
          <Route path="/buy/reality" element={<RealityPage />} />
          <Route path="/buy/tutor" element={<TutorPage />} />
          <Route path="/buy/requirements" element={<RequirementsPage />} />
          <Route path="/buy/safe-room" element={<SafeRoomPage />} />
          <Route path="/buy/search" element={<SearchPage />} />
          <Route path="/admin" element={<AdminPage />} />
        </Routes>
        <Footer />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
