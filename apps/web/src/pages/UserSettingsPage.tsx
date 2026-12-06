import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { CurrencyCode, RegionCode } from '@ns-price/shared';
import { Check, LogOut, Moon, Settings, Sun } from 'lucide-react';
import { useAuthMutations, useCurrentUser } from '../hooks/useTrackerQueries';
import { useTheme } from '../hooks/ThemeContext';

export function UserSettingsPage() {
  const { data: user } = useCurrentUser();
  const { updatePreferences, logout } = useAuthMutations();
  const { theme, setTheme } = useTheme();
  const [savedNotice, setSavedNotice] = useState(false);

  const prefs = user?.preferences ?? {
    inAppEnabled: true,
    emailEnabled: true,
    priceDropAlerts: true,
    targetPriceAlerts: true,
    newDiscountAlerts: true,
    preferredDisplayCurrency: 'PHP' as CurrencyCode,
    defaultRegion: 'PH' as RegionCode,
  };

  const handleToggle = (key: keyof typeof prefs, value: boolean | string) => {
    if (!user) return;
    updatePreferences.mutate(
      { [key]: value },
      {
        onSuccess: () => {
          setSavedNotice(true);
          setTimeout(() => setSavedNotice(false), 2000);
        },
      },
    );
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-xl bg-[#e60012]/10 text-[#e60012]">
            <Settings className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              User Settings
            </h1>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
              Manage appearance, default region preferences, and notification channels.
            </p>
          </div>
        </div>

        {savedNotice && (
          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            <Check className="h-3.5 w-3.5" /> Saved
          </span>
        )}
      </div>

      {/* Account Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#262b38] dark:bg-[#151821]">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Account</h2>
        {user ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-bold text-slate-900 dark:text-white">{user.username}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={() => logout.mutate()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#2c3344] dark:text-slate-200 dark:hover:bg-[#1b1f2b]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Sign in to sync notification preferences and receive Resend email price alerts.
            </p>
            <div className="flex gap-2">
              <Link
                to="/login"
                className="rounded-lg bg-[#e60012] px-4 py-2 text-xs font-bold text-white hover:bg-[#c4000f]"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 dark:border-[#2c3344] dark:text-slate-200"
              >
                Register
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Appearance */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#262b38] dark:bg-[#151821]">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Appearance</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Choose between crisp light mode and OLED-inspired dark mode.
        </p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-bold transition ${
              theme === 'light'
                ? 'border-[#e60012] bg-[#e60012]/10 text-[#e60012]'
                : 'border-slate-200 text-slate-700 dark:border-[#2c3344] dark:text-slate-300'
            }`}
          >
            <Sun className="h-4 w-4" /> Light Mode
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-bold transition ${
              theme === 'dark'
                ? 'border-[#ff4757] bg-[#e60012]/15 text-[#ff4757]'
                : 'border-slate-200 text-slate-700 dark:border-[#2c3344] dark:text-slate-300'
            }`}
          >
            <Moon className="h-4 w-4" /> Dark Mode
          </button>
        </div>
      </section>

      {/* Regional & Notification Preferences */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#262b38] dark:bg-[#151821]">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
          Regional &amp; Alert Preferences
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {user
            ? 'Control which alerts are delivered in-app and via Resend email.'
            : 'Sign in above to customize and persist your alert preferences.'}
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Default Store Region
            </label>
            <select
              disabled={!user}
              value={prefs.defaultRegion}
              onChange={(e) => handleToggle('defaultRegion', e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold disabled:opacity-50 dark:border-[#2c3344] dark:bg-[#1b1f2b]"
            >
              <option value="PH">Philippines (PHP)</option>
              <option value="US">United States (USD)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Preferred Comparison Currency
            </label>
            <select
              disabled={!user}
              value={prefs.preferredDisplayCurrency}
              onChange={(e) => handleToggle('preferredDisplayCurrency', e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold disabled:opacity-50 dark:border-[#2c3344] dark:bg-[#1b1f2b]"
            >
              <option value="PHP">Philippine Peso (₱ PHP)</option>
              <option value="USD">US Dollar ($ USD)</option>
            </select>
          </div>
        </div>

        <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 dark:border-[#262b38]">
          {(
            [
              ['inAppEnabled', 'In-website notifications', 'Show price drop alerts in the notification bell'],
              ['emailEnabled', 'Email notifications (Resend)', 'Send alert emails when triggers fire'],
              ['priceDropAlerts', 'Price drop alerts', 'Notify when any wishlisted game drops in price'],
              ['targetPriceAlerts', 'Target price reached alerts', 'Notify when a game hits your US or PH target'],
              ['newDiscountAlerts', 'New discount alerts', 'Notify when a wishlisted game enters a new eShop sale'],
            ] as const
          ).map(([key, label, desc]) => (
            <label
              key={key}
              className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border border-slate-100 p-3 dark:border-[#232836]"
            >
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">{label}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">{desc}</div>
              </div>
              <input
                type="checkbox"
                disabled={!user}
                checked={Boolean(prefs[key])}
                onChange={(e) => handleToggle(key, e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#e60012] disabled:opacity-40"
              />
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}
