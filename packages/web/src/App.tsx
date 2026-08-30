import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { AdminPage } from './pages/admin/AdminPage';
import { BuyPage } from './pages/buy/BuyPage';
import { FairDealPage } from './pages/buy/FairDealPage';
import { MortgagePage } from './pages/buy/MortgagePage';
import { OnePagerPage } from './pages/buy/OnePagerPage';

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
      <nav className="flex gap-4 text-[15px]">
        <Link to="/buy" className="font-medium text-ink hover:text-primary-strong">
          {t('buy.nav')}
        </Link>
        <Link to="/buy/mortgage" className="text-muted hover:text-primary-strong">
          {t('buy.navMortgage')}
        </Link>
        <Link to="/buy/fair-deal" className="text-muted hover:text-primary-strong">
          {t('buy.navFairDeal')}
        </Link>
      </nav>
      <div className="ms-auto">
        <LanguageSwitcher />
      </div>
    </header>
  );
}

function Home() {
  const { t } = useTranslation();
  // Persona sections land here in the next phases; /admin is the first built section.
  return (
    <div className="mx-auto max-w-3xl px-6 py-16 text-center">
      <h1 className="font-display text-3xl font-bold">{t('brand')}</h1>
      <p className="mt-3 text-muted">כל עסקת נדל"ן שנסגרה. כל מה שהיא יכולה ללמד אתכם.</p>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Header />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/buy" element={<BuyPage />} />
          <Route path="/buy/city/:city" element={<OnePagerPage />} />
          <Route path="/buy/mortgage" element={<MortgagePage />} />
          <Route path="/buy/fair-deal" element={<FairDealPage />} />
          <Route path="/admin" element={<AdminPage />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
