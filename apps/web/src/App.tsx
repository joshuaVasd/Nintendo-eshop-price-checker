import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from './hooks/ThemeContext';
import { AppShell } from './components/AppShell';
import { DashboardPage } from './pages/DashboardPage';
import { BrowseGamesPage } from './pages/BrowseGamesPage';
import { GameDetailsPage } from './pages/GameDetailsPage';
import { RegionalComparePage } from './pages/RegionalComparePage';
import { PriceHistoryPage } from './pages/PriceHistoryPage';
import { BiggestDiscountsPage } from './pages/BiggestDiscountsPage';
import { LowestPricesPage } from './pages/LowestPricesPage';
import { WishlistPage } from './pages/WishlistPage';
import { PriceAlertsPage } from './pages/PriceAlertsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { UserSettingsPage } from './pages/UserSettingsPage';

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
          </AppShell>
        </BrowserRouter>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
