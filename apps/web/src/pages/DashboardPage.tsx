import { Link } from 'react-router-dom';
import type { GameSummary } from '@ns-price/shared';
import {
  ArrowRight,
  ArrowRightLeft,
  Clock,
  Flame,
  Sparkles,
  Star,
  TrendingDown,
} from 'lucide-react';
import { useExchangeRate, useGames } from '../hooks/useTrackerQueries';
import { GameCard } from '../components/GameCard';
import { GameCoverImage } from '../components/GameCoverImage';
import { ErrorState, GameCardSkeletonGrid } from '../components/States';
import { formatCurrency } from '../lib/format';

function SectionHeader({
  title,
  subtitle,
  icon: Icon,
  viewAllTo,
  viewAllLabel = 'View all',
}: {
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  viewAllTo: string;
  viewAllLabel?: string;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
      <div className="flex items-start gap-2.5">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#e60012]/10 text-[#e60012] dark:bg-[#e60012]/20 dark:text-[#ff4757]">
          <Icon className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {title}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>
      </div>
      <Link
        to={viewAllTo}
        className="inline-flex items-center gap-1 text-sm font-semibold text-[#e60012] transition hover:underline dark:text-[#ff4757]"
      >
        {viewAllLabel}
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}

export function DashboardPage() {
  const { data: fx } = useExchangeRate();
  const { data, isLoading, isError, error, refetch } = useGames({
    page: 1,
    pageSize: 50,
    sort: 'discount_desc',
  });

  if (isLoading) {
    return (
      <div className="space-y-8">
        <div className="h-36 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <GameCardSkeletonGrid count={4} />
        <GameCardSkeletonGrid count={4} />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <ErrorState
        message={error instanceof Error ? error.message : 'Failed to load dashboard data.'}
        onRetry={() => refetch()}
      />
    );
  }

  const allGames = data.items;

  const featuredDeals = allGames
    .filter((g) => Math.max(g.us?.discountPercentage ?? 0, g.ph?.discountPercentage ?? 0) > 0)
    .slice(0, 5);

  const biggestDiscounts = [...allGames]
    .filter((g) => Math.max(g.us?.discountPercentage ?? 0, g.ph?.discountPercentage ?? 0) > 0)
    .sort(
      (a, b) =>
        Math.max(b.us?.discountPercentage ?? 0, b.ph?.discountPercentage ?? 0) -
        Math.max(a.us?.discountPercentage ?? 0, a.ph?.discountPercentage ?? 0),
    )
    .slice(0, 5);

  const lowestPrices = [...allGames]
    .filter((g) => {
      const p = Math.min(
        g.ph?.currentPrice ?? Number.POSITIVE_INFINITY,
        g.comparison.usConvertedToPhp ?? Number.POSITIVE_INFINITY,
      );
      return Number.isFinite(p);
    })
    .sort((a, b) => {
      const pa = Math.min(
        a.ph?.currentPrice ?? Number.POSITIVE_INFINITY,
        a.comparison.usConvertedToPhp ?? Number.POSITIVE_INFINITY,
      );
      const pb = Math.min(
        b.ph?.currentPrice ?? Number.POSITIVE_INFINITY,
        b.comparison.usConvertedToPhp ?? Number.POSITIVE_INFINITY,
      );
      return pa - pb;
    })
    .slice(0, 5);

  const recentlyUpdated = [...allGames]
    .sort((a, b) => new Date(b.lastUpdatedAt).getTime() - new Date(a.lastUpdatedAt).getTime())
    .slice(0, 5);

  const popularGames = [...allGames]
    .sort((a, b) => b.popularityScore - a.popularityScore)
    .slice(0, 5);

  // Upcoming Sale Opportunities: games currently NOT discounted whose historical low is meaningfully below current price
  const upcomingOpportunities: GameSummary[] = allGames
    .filter((g) => {
      const bestDiscount = Math.max(g.us?.discountPercentage ?? 0, g.ph?.discountPercentage ?? 0);
      const usHasPastDrop =
        g.us?.currentPrice && g.us.historicalLowest && g.us.historicalLowest < g.us.currentPrice * 0.9;
      const phHasPastDrop =
        g.ph?.currentPrice && g.ph.historicalLowest && g.ph.historicalLowest < g.ph.currentPrice * 0.9;
      return bestDiscount === 0 && Boolean(usHasPastDrop || phHasPastDrop);
    })
    .slice(0, 5);

  const phCheaperCount = allGames.filter((g) => g.comparison.cheapestRegion === 'PH').length;
  const usCheaperCount = allGames.filter((g) => g.comparison.cheapestRegion === 'US').length;
  const onSaleCount = allGames.filter(
    (g) => Math.max(g.us?.discountPercentage ?? 0, g.ph?.discountPercentage ?? 0) > 0,
  ).length;

  return (
    <div className="space-y-10">
      {/* Compact Command Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-[#262b38] dark:bg-[#151821]">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Nintendo eShop Price Tracker — US &amp; Philippines
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Compare official US (USD) and Philippine (PHP) Nintendo Switch digital store prices
              side by side, spot all-time lows, and set per-region target price alerts.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <Link
                to="/compare"
                className="inline-flex items-center gap-2 rounded-lg bg-[#e60012] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#c4000f]"
              >
                <ArrowRightLeft className="h-4 w-4" />
                Compare US vs PH Prices
              </Link>
              <Link
                to="/games"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-[#2c3344] dark:bg-[#1b1f2b] dark:text-slate-100 dark:hover:bg-[#232836]"
              >
                Browse All Games
              </Link>
              <Link
                to="/alerts"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-[#2c3344] dark:text-slate-300 dark:hover:bg-[#1b1f2b]"
              >
                Manage Price Alerts
              </Link>
            </div>
          </div>

          {/* Compact Live Summary Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:w-[440px] lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 dark:border-[#262b38] dark:bg-[#1b1f2b]">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Deals</div>
              <div className="mt-0.5 text-xl font-extrabold text-[#e60012] dark:text-[#ff4757] tabular-nums">
                {onSaleCount}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 dark:border-[#262b38] dark:bg-[#1b1f2b]">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">USD → PHP Rate</div>
              <div className="mt-0.5 text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                {fx ? `₱${fx.rate.toFixed(2)}` : '—'}
              </div>
            </div>
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-3.5 py-3 dark:border-emerald-900/50 dark:bg-emerald-950/25">
              <div className="text-xs font-medium text-emerald-800 dark:text-emerald-300">Cheaper in PH</div>
              <div className="mt-0.5 text-xl font-extrabold text-emerald-800 dark:text-emerald-200 tabular-nums">
                {phCheaperCount}
              </div>
            </div>
            <div className="rounded-xl border border-blue-200/80 bg-blue-50/50 px-3.5 py-3 dark:border-blue-900/50 dark:bg-blue-950/25">
              <div className="text-xs font-medium text-blue-800 dark:text-blue-300">Cheaper in US</div>
              <div className="mt-0.5 text-xl font-extrabold text-blue-800 dark:text-blue-200 tabular-nums">
                {usCheaperCount}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 1. Featured Deals */}
      <section>
        <SectionHeader
          title="Featured Deals"
          subtitle="Highlighted Switch games currently discounted on the US or Philippine eShop"
          icon={Sparkles}
          viewAllTo="/games?discountedOnly=true"
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {featuredDeals.map((game) => (
            <GameCard key={game.id} game={game} />
          ))}
        </div>
      </section>

      {/* 2. Biggest Discounts */}
      <section>
        <SectionHeader
          title="Biggest Discounts"
          subtitle="Highest percentage price drops across US and PH storefronts"
          icon={Flame}
          viewAllTo="/deals/biggest-discounts"
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {biggestDiscounts.map((game) => (
            <GameCard key={game.id} game={game} />
          ))}
        </div>
      </section>

      {/* 3. Lowest Prices */}
      <section>
        <SectionHeader
          title="Lowest Prices"
          subtitle="Most affordable Switch titles comparing actual USD and PHP regional pricing"
          icon={TrendingDown}
          viewAllTo="/deals/lowest-prices"
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {lowestPrices.map((game) => (
            <GameCard key={game.id} game={game} />
          ))}
        </div>
      </section>

      {/* 4. Recently Updated */}
      <section>
        <SectionHeader
          title="Recently Updated"
          subtitle="Titles with the freshest price verification checks"
          icon={Clock}
          viewAllTo="/games?sort=recently_updated"
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {recentlyUpdated.map((game) => (
            <GameCard key={game.id} game={game} />
          ))}
        </div>
      </section>

      {/* 5. Popular Games */}
      <section>
        <SectionHeader
          title="Popular Games"
          subtitle="Most-tracked Nintendo Switch titles with live US vs. PH comparison"
          icon={Star}
          viewAllTo="/games"
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {popularGames.map((game) => (
            <GameCard key={game.id} game={game} />
          ))}
        </div>
      </section>

      {/* 6. Upcoming Sale Opportunities */}
      <section>
        <SectionHeader
          title="Upcoming Sale Opportunities"
          subtitle="Currently full-price games with historical discount cycles worth adding to your alert list"
          icon={Clock}
          viewAllTo="/alerts"
          viewAllLabel="Set alerts"
        />
        {upcomingOpportunities.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {upcomingOpportunities.map((game) => (
              <div
                key={game.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-[#262b38] dark:bg-[#151821]"
              >
                <div className="flex items-center gap-3.5">
                  <GameCoverImage
                    src={game.coverImage}
                    alt={game.title}
                    className="w-28 shrink-0 rounded-lg"
                  />
                  <div>
                    <Link
                      to={`/games/${game.id}`}
                      className="font-bold text-slate-900 hover:text-[#e60012] dark:text-white dark:hover:text-[#ff4757]"
                    >
                      {game.title}
                    </Link>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                      US: {formatCurrency(game.us?.currentPrice, 'USD')} (Hist. low:{' '}
                      <strong>{formatCurrency(game.us?.historicalLowest, 'USD')}</strong>)
                      <br />
                      PH: {formatCurrency(game.ph?.currentPrice, 'PHP')} (Hist. low:{' '}
                      <strong>{formatCurrency(game.ph?.historicalLowest, 'PHP')}</strong>)
                    </p>
                  </div>
                </div>
                <Link
                  to={`/games/${game.id}`}
                  className="shrink-0 rounded-lg border border-[#e60012] px-3.5 py-2 text-center text-xs font-bold text-[#e60012] transition hover:bg-[#e60012] hover:text-white dark:border-[#ff4757] dark:text-[#ff4757] dark:hover:bg-[#ff4757] dark:hover:text-white"
                >
                  Track Price
                </Link>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500 dark:border-[#262b38] dark:bg-[#151821]">
            All tracked games with historical drops are currently discounted!
          </p>
        )}
      </section>
    </div>
  );
}
