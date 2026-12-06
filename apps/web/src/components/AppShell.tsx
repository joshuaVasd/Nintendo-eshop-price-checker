import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  Bell,
  Flame,
  Gamepad2,
  Heart,
  History,
  LayoutDashboard,
  LogIn,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  Tag,
  TrendingDown,
  User,
  X,
} from 'lucide-react';
import { useTheme } from '../hooks/ThemeContext';
import {
  useCurrentUser,
  useExchangeRate,
  useNotifications,
  useWishlist,
} from '../hooks/useTrackerQueries';

const PRIMARY_NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/games', label: 'Browse', icon: Gamepad2 },
  { to: '/compare', label: 'US vs PH', icon: ArrowLeftRight },
  { to: '/deals/biggest-discounts', label: 'Discounts', icon: Flame },
  { to: '/deals/lowest-prices', label: 'Lowest', icon: TrendingDown },
  { to: '/history', label: 'History', icon: History },
];

const USER_NAV = [
  { to: '/wishlist', label: 'Wishlist', icon: Heart },
  { to: '/alerts', label: 'Alerts', icon: Tag },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');

  const { data: fx } = useExchangeRate();
  const { data: user } = useCurrentUser();
  const { data: wishlist = [] } = useWishlist();
  const { data: notifications = [] } = useNotifications();

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickSearch.trim();
    navigate(trimmed ? `/games?q=${encodeURIComponent(trimmed)}` : '/games');
    setMobileOpen(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#f6f7f9] text-slate-900 dark:bg-[#0d0f14] dark:text-slate-100">
      {/* Stage 1 DEMO DATA Transparency Banner */}
      <div className="border-b border-amber-300/70 bg-amber-50 px-4 py-1.5 text-center text-xs font-medium text-amber-950 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-200">
        <span className="mr-2 inline-block rounded bg-amber-600 px-1.5 py-0.5 text-[10px] font-extrabold tracking-wide text-white">
          DEMO DATA
        </span>
        Stage 1 Frontend Foundation — displaying clearly labeled sample data until Stage 2 (PostgreSQL API) &amp; Stage 3 (Live US/PH Nintendo eShop sync) connect.
      </div>

      {/* Main Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-[#262b38] dark:bg-[#12151e]/95">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 lg:hidden dark:border-[#262b38] dark:text-slate-300 dark:hover:bg-[#1b1f2b]"
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <Link to="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e60012] text-white shadow-sm">
                <Gamepad2 className="h-5 w-5" />
              </div>
              <div className="leading-tight">
                <span className="block text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-white">
                  SwitchPrice
                </span>
                <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  US &amp; PH eShop
                </span>
              </div>
            </Link>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Main navigation">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-[13px] font-semibold transition ${
                      isActive
                        ? 'bg-[#e60012]/10 text-[#e60012] dark:bg-[#e60012]/20 dark:text-[#ff4757]'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#1b1f2b] dark:hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>

          {/* Search + Utility Controls */}
          <div className="flex shrink-0 items-center gap-2">
            <form onSubmit={handleQuickSearch} className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search games..."
                aria-label="Search Switch games"
                className="h-9 w-40 rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition focus:w-52 focus:border-[#e60012] focus:bg-white focus:outline-none dark:border-[#262b38] dark:bg-[#1b1f2b] dark:text-white dark:focus:border-[#ff4757] xl:w-48"
              />
            </form>

            {fx && (
              <div
                className="hidden shrink-0 items-center whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-600 tabular-nums xl:flex dark:border-[#262b38] dark:bg-[#1b1f2b] dark:text-slate-300"
                title={`Exchange rate source: ${fx.provider}`}
              >
                $1 = ₱{fx.rate.toFixed(2)}
              </div>
            )}

            <Link
              to="/wishlist"
              aria-label="Wishlist"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#1b1f2b] dark:hover:text-white"
            >
              <Heart className="h-4 w-4" />
              {wishlist.length > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#e60012] px-1 text-[10px] font-bold text-white tabular-nums">
                  {wishlist.length}
                </span>
              )}
            </Link>

            <Link
              to="/notifications"
              aria-label="Notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#1b1f2b] dark:hover:text-white"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#e60012] px-1 text-[10px] font-bold text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-[#262b38] dark:text-slate-300 dark:hover:bg-[#1b1f2b] dark:hover:text-white"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {user ? (
              <Link
                to="/settings"
                className="hidden shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 sm:inline-flex dark:border-[#262b38] dark:bg-[#1b1f2b] dark:text-slate-200"
              >
                <User className="h-3.5 w-3.5 shrink-0 text-[#e60012]" />
                {user.username}
              </Link>
            ) : (
              <Link
                to="/login"
                className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#e60012] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#c4000f] sm:inline-flex"
              >
                <LogIn className="h-3.5 w-3.5 shrink-0" />
                Sign In
              </Link>
            )}
          </div>
        </div>

        {/* Secondary Sub-nav for User Tools (Desktop) */}
        <div className="hidden border-t border-slate-100 bg-slate-50/70 lg:block dark:border-[#1e222e] dark:bg-[#0f1118]">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-1.5 text-xs">
            <div className="flex items-center gap-4">
              {USER_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-1.5 font-semibold transition ${
                        isActive
                          ? 'text-[#e60012] dark:text-[#ff4757]'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                      }`
                    }
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </NavLink>
                );
              })}
            </div>
            <div className="text-slate-500 dark:text-slate-400">
              Tracking Nintendo Switch prices across <strong>United States (USD)</strong> &amp;{' '}
              <strong>Philippines (PHP)</strong>
            </div>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="border-t border-slate-200 bg-white px-4 pb-4 pt-3 lg:hidden dark:border-[#262b38] dark:bg-[#151821]">
            <form onSubmit={handleQuickSearch} className="relative mb-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search Switch games..."
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm dark:border-[#262b38] dark:bg-[#1b1f2b]"
              />
            </form>

            <div className="grid grid-cols-2 gap-1.5">
              {[...PRIMARY_NAV, ...USER_NAV].map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${
                        isActive
                          ? 'bg-[#e60012]/10 text-[#e60012] dark:bg-[#e60012]/20 dark:text-[#ff4757]'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#1b1f2b]'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </NavLink>
                );
              })}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-[#262b38]">
              {user ? (
                <Link
                  to="/settings"
                  onClick={() => setMobileOpen(false)}
                  className="text-sm font-semibold text-slate-800 dark:text-slate-200"
                >
                  Signed in as {user.username}
                </Link>
              ) : (
                <div className="flex gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg bg-[#e60012] px-4 py-2 text-xs font-bold text-white"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold dark:border-[#2c3344]"
                  >
                    Register
                  </Link>
                </div>
              )}
              {fx && (
                <span className="text-xs font-semibold text-slate-500 tabular-nums">
                  $1 = ₱{fx.rate.toFixed(2)}
                </span>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 text-xs text-slate-500 dark:border-[#262b38] dark:bg-[#12151e] dark:text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <p className="font-semibold text-slate-700 dark:text-slate-300">
              SwitchPrice — Nintendo eShop Price Tracker (United States &amp; Philippines)
            </p>
            <p className="mt-1">
              Independent price tracking tool. Not affiliated with Nintendo Co., Ltd. Original regional prices in USD and PHP are always preserved separately from currency conversions.
            </p>
          </div>
          <div className="flex flex-wrap gap-4 font-medium">
            <Link to="/games" className="hover:text-[#e60012]">
              Browse Games
            </Link>
            <Link to="/compare" className="hover:text-[#e60012]">
              US vs PH Compare
            </Link>
            <Link to="/alerts" className="hover:text-[#e60012]">
              Price Alerts
            </Link>
            <Link to="/settings" className="hover:text-[#e60012]">
              Settings
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
