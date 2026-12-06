import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from './hooks/ThemeContext';
import { AppShell } from './components/AppShell';
import { GameCardSkeletonGrid } from './components/States';

const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const BrowseGamesPage = lazy(() =>
  import('./pages/BrowseGamesPage').then((m) => ({ default: m.BrowseGamesPage })),
);
const GameDetailsPage = lazy(() =>
  import('./pages/GameDetailsPage').then((m) => ({ default: m.GameDetailsPage })),
);
const RegionalComparePage = lazy(() =>
  import('./pages/RegionalComparePage').then((m) => ({ default: m.RegionalComparePage })),
);
const PriceHistoryPage = lazy(() =>
  import('./pages/PriceHistoryPage').then((m) => ({ default: m.PriceHistoryPage })),
);
const BiggestDiscountsPage = lazy(() =>
  import('./pages/BiggestDiscountsPage').then((m) => ({ default: m.BiggestDiscountsPage })),
);
const LowestPricesPage = lazy(() =>
  import('./pages/LowestPricesPage').then((m) => ({ default: m.LowestPricesPage })),
);
const WishlistPage = lazy(() =>
  import('./pages/WishlistPage').then((m) => ({ default: m.WishlistPage })),
);
const PriceAlertsPage = lazy(() =>
  import('./pages/PriceAlertsPage').then((m) => ({ default: m.PriceAlertsPage })),
);
const NotificationsPage = lazy(() =>
  import('./pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage })),
);
const LoginPage = lazy(() =>
  import('./pages/AuthPages').then((m) => ({ default: m.LoginPage })),
);
const RegisterPage = lazy(() =>
  import('./pages/AuthPages').then((m) => ({ default: m.RegisterPage })),
);
const UserSettingsPage = lazy(() =>
  import('./pages/UserSettingsPage').then((m) => ({ default: m.UserSettingsPage })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <BrowserRouter>
          <AppShell>
            <Suspense fallback={<GameCardSkeletonGrid count={4} />}>
              <Routes>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/games" element={<BrowseGamesPage />} />
                <Route path="/games/:id" element={<GameDetailsPage />} />
                <Route path="/compare" element={<RegionalComparePage />} />
                <Route path="/history" element={<PriceHistoryPage />} />
                <Route path="/deals/biggest-discounts" element={<BiggestDiscountsPage />} />
                <Route path="/deals/lowest-prices" element={<LowestPricesPage />} />
                <Route path="/wishlist" element={<WishlistPage />} />
                <Route path="/alerts" element={<PriceAlertsPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/settings" element={<UserSettingsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </AppShell>
        </BrowserRouter>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
