import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { GameSortOption, RegionCode } from '@ns-price/shared';
import { ArrowRightLeft, CheckCircle2, Info } from 'lucide-react';
import { useExchangeRate, useGames } from '../hooks/useTrackerQueries';
import { CheapestRegionBadge } from '../components/DealScoreBadge';
import { GameCoverImage } from '../components/GameCoverImage';
import { ErrorState, GameCardSkeletonGrid } from '../components/States';
import { formatCurrency } from '../lib/format';

export function RegionalComparePage() {
  const [showConverted, setShowConverted] = useState(true);
  const [cheapestFilter, setCheapestFilter] = useState<RegionCode | 'ALL'>('ALL');
  const [onlyBothRegions, setOnlyBothRegions] = useState(false);
  const [sort, setSort] = useState<GameSortOption>('price_diff_desc');

  const { data: fx } = useExchangeRate();
  const { data, isLoading, isError, refetch } = useGames({
    cheapestRegion: cheapestFilter,
    availableInBoth: onlyBothRegions,
    sort,
    page: 1,
    pageSize: 50,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Regional Price Comparison — US vs. Philippines
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 tabular-nums">
            Compare actual United States (USD) and Philippine (PHP) eShop prices. Active conversion
            reference: <strong>1 USD = ₱{fx ? fx.rate.toFixed(2) : '—'}</strong>.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowConverted((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 transition hover:bg-slate-50 dark:border-[#2c3344] dark:bg-[#151821] dark:text-slate-100"
        >
          <ArrowRightLeft className="h-4 w-4 text-[#e60012]" />
          {showConverted ? 'Showing Converted Equivalents' : 'Show Converted Equivalents'}
        </button>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-[#262b38] dark:bg-[#151821]">
        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', 'PH', 'US'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setCheapestFilter(r)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                cheapestFilter === r
                  ? 'bg-[#e60012] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-[#1b1f2b] dark:text-slate-300'
              }`}
            >
              {r === 'ALL'
                ? 'All Comparisons'
                : r === 'PH'
                  ? 'Cheaper in Philippines'
                  : 'Cheaper in United States'}
            </button>
          ))}

          <label className="ml-2 inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={onlyBothRegions}
              onChange={(e) => setOnlyBothRegions(e.target.checked)}
              className="h-4 w-4 accent-[#e60012]"
            />
            Listed in both regions only
          </label>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="compare-sort" className="text-xs font-semibold text-slate-500">
            Sort
          </label>
          <select
            id="compare-sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as GameSortOption)}
            className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold dark:border-[#2c3344] dark:bg-[#1b1f2b]"
          >
            <option value="price_diff_desc">Biggest Regional Price Difference</option>
            <option value="cheapest_region">Cheapest Region (PH first)</option>
            <option value="discount_desc">Highest Discount %</option>
            <option value="price_asc">Lowest Price</option>
            <option value="title_asc">Alphabetical</option>
          </select>
        </div>
      </div>

      {/* Comparison Matrix */}
      {isLoading ? (
        <GameCardSkeletonGrid count={4} />
      ) : isError || !data ? (
        <ErrorState message="Failed to load regional comparison table." onRetry={() => refetch()} />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-[#262b38] dark:bg-[#151821]">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 dark:border-[#262b38] dark:bg-[#1b1f2b] dark:text-slate-300">
                <th className="px-4 py-3">Game</th>
                <th className="px-3 py-3 text-right">US Store (USD)</th>
                <th className="px-3 py-3 text-right">PH Store (PHP)</th>
                {showConverted && (
                  <th className="px-3 py-3 text-right">US Converted (est. PHP)</th>
                )}
                <th className="px-3 py-3 text-right">Price Difference</th>
                <th className="px-4 py-3 text-right">Better Region</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#232836]">
              {data.items.map((game) => (
                <tr
                  key={game.id}
                  className="transition hover:bg-slate-50/80 dark:hover:bg-[#1b1f2b]/70"
                >
                  <td className="px-4 py-3">
                    <Link
                      to={`/games/${game.id}`}
                      className="flex items-center gap-3 font-semibold text-slate-900 hover:text-[#e60012] dark:text-white dark:hover:text-[#ff4757]"
                    >
                      <GameCoverImage
                        src={game.coverImage}
                        alt={game.title}
                        className="w-20 shrink-0 rounded"
                      />
                      <div>
                        <div className="line-clamp-1">{game.title}</div>
                        <div className="text-[11px] font-normal text-slate-500">
                          {game.publisher}
                        </div>
                      </div>
                    </Link>
                  </td>

                  <td className="px-3 py-3 text-right tabular-nums">
                    {game.comparison.usAvailable && game.us ? (
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {formatCurrency(game.us.currentPrice, 'USD')}
                        </span>
                        {game.us.discountPercentage > 0 && (
                          <span className="ml-1.5 text-[11px] text-slate-400 line-through">
                            {formatCurrency(game.us.originalPrice, 'USD')}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                        <Info className="h-3 w-3" /> Unlisted
                      </span>
                    )}
                  </td>

                  <td className="px-3 py-3 text-right tabular-nums">
                    {game.comparison.phAvailable && game.ph ? (
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {formatCurrency(game.ph.currentPrice, 'PHP')}
                        </span>
                        {game.ph.discountPercentage > 0 && (
                          <span className="ml-1.5 text-[11px] text-slate-400 line-through">
                            {formatCurrency(game.ph.originalPrice, 'PHP')}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                        <Info className="h-3 w-3" /> Unlisted
                      </span>
                    )}
                  </td>

                  {showConverted && (
                    <td className="px-3 py-3 text-right text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {game.comparison.usConvertedToPhp !== null
                        ? `≈ ${formatCurrency(game.comparison.usConvertedToPhp, 'PHP')}`
                        : '—'}
                    </td>
                  )}

                  <td className="px-3 py-3 text-right tabular-nums">
                    {game.comparison.availableInBoth && game.comparison.savingsPhp !== null ? (
                      game.comparison.savingsPhp === 0 ? (
                        <span className="text-xs text-slate-400">Equal</span>
                      ) : (
                        <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                          {formatCurrency(game.comparison.savingsPhp, 'PHP')} (
                          {game.comparison.savingsPercentage}%)
                        </div>
                      )
                    ) : (
                      <span className="text-xs text-slate-400">Single region</span>
                    )}
                  </td>

                  <td className="px-4 py-3 text-right">
                    <CheapestRegionBadge comparison={game.comparison} compact />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex items-center gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-2.5 text-xs text-slate-500 dark:border-[#262b38] dark:bg-[#12151e] dark:text-slate-400">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            Original store prices in USD and PHP are never overwritten by currency conversion.
          </div>
        </div>
      )}
    </div>
  );
}
