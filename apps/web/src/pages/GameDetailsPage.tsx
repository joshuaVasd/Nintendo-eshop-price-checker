import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { RegionCode } from '@ns-price/shared';
import {
  ArrowLeft,
  BellPlus,
  Building2,
  Calendar,
  Check,
  Clock,
  Heart,
  Layers,
  Tag,
} from 'lucide-react';
import {
  useCurrentUser,
  useGame,
  usePriceAlertMutations,
  usePriceAlerts,
  useWishlist,
  useWishlistMutations,
} from '../hooks/useTrackerQueries';
import { RegionalComparisonCard } from '../components/RegionalComparisonCard';
import { PriceHistoryChart } from '../components/PriceHistoryChart';
import { DealScoreBadge } from '../components/DealScoreBadge';
import { GameCoverImage } from '../components/GameCoverImage';
import { EmptyState, ErrorState } from '../components/States';
import { formatCurrency, formatRelativeTime, formatShortDate } from '../lib/format';

export function GameDetailsPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { data: user } = useCurrentUser();
  const { data: game, isLoading, isError, refetch } = useGame(id);
  const { data: wishlist = [] } = useWishlist();
  const { add: addWish, remove: removeWish } = useWishlistMutations();
  const { data: alerts = [] } = usePriceAlerts();
  const { create: createAlert } = usePriceAlertMutations();

  const [showConverted, setShowConverted] = useState(true);
  const [alertRegion, setAlertRegion] = useState<RegionCode>('PH');
  const [targetInput, setTargetInput] = useState('');
  const [alertFeedback, setAlertFeedback] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-64 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-56 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
      </div>
    );
  }

  if (isError) {
    return <ErrorState message="Could not load game details." onRetry={() => refetch()} />;
  }

  if (!game) {
    return (
      <EmptyState
        title="Game not found"
        description="The requested Nintendo Switch listing could not be found in the tracked catalog."
        action={
          <Link
            to="/games"
            className="rounded-lg bg-[#e60012] px-4 py-2 text-sm font-bold text-white"
          >
            Back to Browse Games
          </Link>
        }
      />
    );
  }

  const isWishlisted = wishlist.some((w) => w.gameId === game.id);
  const existingGameAlerts = alerts.filter((a) => a.gameId === game.id);

  const selectedSnapshot = alertRegion === 'US' ? game.us : game.ph;
  const selectedCurrency = alertRegion === 'US' ? 'USD' : 'PHP';

  const handleSaveAlert = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    const parsed = Number(targetInput);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setAlertFeedback('Enter a valid non-negative target price.');
      return;
    }
    createAlert.mutate(
      { gameId: game.id, region: alertRegion, targetPrice: parsed },
      {
        onSuccess: () => {
          setAlertFeedback(
            `Target alert saved for ${alertRegion}: notify at ${formatCurrency(parsed, selectedCurrency)} or below.`,
          );
          setTargetInput('');
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      <Link
        to="/games"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-[#e60012] dark:text-slate-400 dark:hover:text-[#ff4757]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to all games
      </Link>

      {/* Hero Info Card */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-[#262b38] dark:bg-[#151821]">
        <div className="grid grid-cols-1 items-start lg:grid-cols-[440px_1fr]">
          <div className="p-4 lg:p-5">
            <GameCoverImage
              src={game.coverImage}
              alt={game.title}
              loading="eager"
              className="rounded-xl border border-slate-200 dark:border-[#262b38]"
            />
          </div>

          <div className="flex flex-col justify-between p-6">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-[#1b1f2b] dark:text-slate-300">
                  {game.platform}
                </span>
                {game.genres.map((g) => (
                  <span
                    key={g}
                    className="rounded-md border border-slate-200 px-2 py-0.5 text-xs font-medium text-slate-600 dark:border-[#2c3344] dark:text-slate-400"
                  >
                    {g}
                  </span>
                ))}
                {game.isDemoData && (
                  <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
                    DEMO DATA
                  </span>
                )}
              </div>

              <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                {game.title}
              </h1>

              <p className="mt-3 max-w-[70ch] text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {game.description}
              </p>

              {/* Metadata */}
              <dl className="mt-5 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-[#1b1f2b]">
                  <dt className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                    <Building2 className="h-3.5 w-3.5" /> Publisher
                  </dt>
                  <dd className="mt-1 font-semibold text-slate-900 dark:text-white">
                    {game.publisher}
                  </dd>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-[#1b1f2b]">
                  <dt className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                    <Layers className="h-3.5 w-3.5" /> Developer
                  </dt>
                  <dd className="mt-1 font-semibold text-slate-900 dark:text-white">
                    {game.developer ?? 'Not listed'}
                  </dd>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-[#1b1f2b]">
                  <dt className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                    <Calendar className="h-3.5 w-3.5" /> Release Date
                  </dt>
                  <dd className="mt-1 font-semibold text-slate-900 dark:text-white">
                    {formatShortDate(game.releaseDate)}
                  </dd>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-[#1b1f2b]">
                  <dt className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                    <Clock className="h-3.5 w-3.5" /> Last Updated
                  </dt>
                  <dd className="mt-1 font-semibold text-slate-900 dark:text-white tabular-nums">
                    {formatRelativeTime(game.lastUpdatedAt)}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Action Bar + Deal Evaluation */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 dark:border-[#262b38]">
              <DealScoreBadge evaluation={game.dealEvaluation} showReason />

              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    navigate('/login');
                    return;
                  }
                  if (isWishlisted) removeWish.mutate(game.id);
                  else addWish.mutate(game.id);
                }}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold transition ${
                  isWishlisted
                    ? 'border border-[#e60012] bg-[#e60012]/10 text-[#e60012] dark:border-[#ff4757] dark:text-[#ff4757]'
                    : 'bg-[#e60012] text-white hover:bg-[#c4000f]'
                }`}
              >
                <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`} />
                {isWishlisted ? 'Saved in Wishlist' : 'Add to Wishlist'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Regional Price Comparison Table */}
      <RegionalComparisonCard
        game={game}
        showConverted={showConverted}
        onToggleConverted={() => setShowConverted((v) => !v)}
      />

      {/* Interactive Price History Chart */}
      <PriceHistoryChart
        gameId={game.id}
        initialRegion={game.comparison.cheapestRegion === 'US' ? 'US' : 'PH'}
        usAvailable={game.comparison.usAvailable}
        phAvailable={game.comparison.phAvailable}
      />

      {/* Quick Per-Region Target Price Alert Creator */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#262b38] dark:bg-[#151821]">
        <div className="mb-4 flex items-center gap-2">
          <BellPlus className="h-5 w-5 text-[#e60012]" />
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Set Regional Price Alert
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Set separate target prices for the US (USD) and Philippine (PHP) eShops.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveAlert} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Region
            </label>
            <select
              value={alertRegion}
              onChange={(e) => setAlertRegion(e.target.value as RegionCode)}
              className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-semibold dark:border-[#2c3344] dark:bg-[#1b1f2b]"
            >
              <option value="PH" disabled={!game.comparison.phAvailable}>
                Philippines (PHP) {!game.comparison.phAvailable ? '— Unavailable' : ''}
              </option>
              <option value="US" disabled={!game.comparison.usAvailable}>
                United States (USD) {!game.comparison.usAvailable ? '— Unavailable' : ''}
              </option>
            </select>
          </div>

          <div className="flex-1">
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Target Price ({selectedCurrency}) — Current:{' '}
              <span className="tabular-nums">
                {formatCurrency(selectedSnapshot?.currentPrice, selectedCurrency)}
              </span>
            </label>
            <input
              type="number"
              step={alertRegion === 'US' ? '0.01' : '1'}
              min={0}
              required
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              placeholder={
                alertRegion === 'US' ? 'Enter target USD (e.g. 39.99)' : 'Enter target PHP (e.g. 2200)'
              }
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 tabular-nums focus:border-[#e60012] focus:bg-white focus:outline-none dark:border-[#2c3344] dark:bg-[#1b1f2b] dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-[#ff4757] dark:focus:bg-[#232836]"
            />
          </div>

          <button
            type="submit"
            disabled={!selectedSnapshot || selectedSnapshot.currentPrice === null}
            className="h-10 rounded-lg bg-[#e60012] px-5 text-sm font-bold text-white transition hover:bg-[#c4000f] disabled:opacity-40"
          >
            Save Alert
          </button>
        </form>

        {alertFeedback && (
          <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <Check className="h-4 w-4" />
            {alertFeedback}
          </p>
        )}

        {existingGameAlerts.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-3 dark:border-[#262b38]">
            <div className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              Active alerts for this title
            </div>
            <div className="flex flex-wrap gap-2">
              {existingGameAlerts.map((a) => (
                <span
                  key={a.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold tabular-nums dark:border-[#2c3344] dark:bg-[#1b1f2b]"
                >
                  <Tag className="h-3.5 w-3.5 text-[#e60012]" />
                  {a.region}: {formatCurrency(a.targetPrice, a.currency)}
                  {a.triggered && (
                    <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] text-white">
                      Reached
                    </span>
                  )}
                </span>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
