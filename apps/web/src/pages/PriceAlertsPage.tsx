import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { RegionCode } from '@ns-price/shared';
import { BellRing, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import {
  useCurrentUser,
  useGames,
  usePriceAlertMutations,
  usePriceAlerts,
} from '../hooks/useTrackerQueries';
import { EmptyState, ErrorState } from '../components/States';
import { GameCoverImage } from '../components/GameCoverImage';
import { formatCurrency } from '../lib/format';

export function PriceAlertsPage() {
  const { data: user, isLoading: authLoading } = useCurrentUser();
  const { data: alerts = [], isLoading, isError, refetch } = usePriceAlerts();
  const { data: catalog } = useGames({ page: 1, pageSize: 50, sort: 'title_asc' });
  const { create, update, remove } = usePriceAlertMutations();

  const [selectedGameId, setSelectedGameId] = useState('');
  const [region, setRegion] = useState<RegionCode>('PH');
  const [targetPrice, setTargetPrice] = useState('');

  const gameId = selectedGameId || catalog?.items?.[0]?.id || '';

  if (!authLoading && !user) {
    return (
      <EmptyState
        title="Sign in to manage price alerts"
        description="Your US and Philippine target price alerts are private to your account."
        action={
          <Link
            to="/login"
            className="rounded-lg bg-[#e60012] px-4 py-2 text-sm font-bold text-white hover:bg-[#c4000f]"
          >
            Sign In
          </Link>
        }
      />
    );
  }

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(targetPrice);
    if (!gameId || !Number.isFinite(numeric) || numeric < 0) return;
    create.mutate(
      { gameId, region, targetPrice: numeric },
      { onSuccess: () => setTargetPrice('') },
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-xl bg-[#e60012]/10 text-[#e60012]">
          <BellRing className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Price Alerts
          </h1>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            Configure separate target prices for US (USD) and Philippines (PHP) storefronts.
          </p>
        </div>
      </div>

      {/* Create New Alert Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#262b38] dark:bg-[#151821]">
        <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
          Create Regional Target Price Alert
        </h2>
        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <select
            value={gameId}
            onChange={(e) => setSelectedGameId(e.target.value)}
            aria-label="Select game"
            className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-medium sm:col-span-2 dark:border-[#2c3344] dark:bg-[#1b1f2b]"
          >
            {(catalog?.items ?? []).map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>

          <select
            value={region}
            onChange={(e) => setRegion(e.target.value as RegionCode)}
            aria-label="Select region"
            className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-semibold dark:border-[#2c3344] dark:bg-[#1b1f2b]"
          >
            <option value="PH">Philippines (PHP)</option>
            <option value="US">United States (USD)</option>
          </select>

          <div className="flex gap-2">
            <input
              type="number"
              min={0}
              step={region === 'US' ? '0.01' : '1'}
              required
              value={targetPrice}
              onChange={(e) => setTargetPrice(e.target.value)}
              placeholder={region === 'US' ? 'Target $' : 'Target ₱'}
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 tabular-nums focus:border-[#e60012] focus:bg-white focus:outline-none dark:border-[#2c3344] dark:bg-[#1b1f2b] dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-[#ff4757] dark:focus:bg-[#232836]"
            />
            <button
              type="submit"
              className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg bg-[#e60012] px-4 text-sm font-bold text-white hover:bg-[#c4000f]"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </div>
        </form>
      </section>

      {/* Alerts List */}
      {isLoading ? (
        <div className="h-40 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
      ) : isError ? (
        <ErrorState message="Failed to load price alerts." onRetry={() => refetch()} />
      ) : alerts.length === 0 ? (
        <EmptyState
          title="No price alerts configured"
          description="Create an alert above to get notified when a Switch title drops to your desired US or Philippine price."
        />
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-[#262b38] dark:bg-[#151821]"
            >
              <div className="flex items-center gap-3.5">
                <GameCoverImage
                  src={alert.gameCoverImage}
                  alt={alert.gameTitle}
                  className="w-24 shrink-0 rounded-lg"
                />
                <div>
                  <Link
                    to={`/games/${alert.gameId}`}
                    className="font-bold text-slate-900 hover:text-[#e60012] dark:text-white dark:hover:text-[#ff4757]"
                  >
                    {alert.gameTitle}
                  </Link>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs tabular-nums">
                    <span
                      className={`rounded px-2 py-0.5 font-bold ${
                        alert.region === 'PH'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                      }`}
                    >
                      {alert.region} Store
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">
                      Target: <strong>{formatCurrency(alert.targetPrice, alert.currency)}</strong>
                    </span>
                    <span className="text-slate-500">
                      Current: {formatCurrency(alert.currentPrice, alert.currency)}
                    </span>
                    {alert.triggered && (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-0.5 font-bold text-white">
                        <CheckCircle2 className="h-3 w-3" /> Target Reached
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    update.mutate({ id: alert.id, updates: { enabled: !alert.enabled } })
                  }
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                    alert.enabled
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : 'border-slate-200 bg-slate-100 text-slate-500 dark:border-[#2c3344] dark:bg-[#1b1f2b]'
                  }`}
                >
                  {alert.enabled ? 'Active' : 'Paused'}
                </button>
                <button
                  type="button"
                  onClick={() => remove.mutate(alert.id)}
                  aria-label={`Delete alert for ${alert.gameTitle}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-[#2c3344] dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
