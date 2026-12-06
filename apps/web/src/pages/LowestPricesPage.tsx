import { useState } from 'react';
import { TrendingDown } from 'lucide-react';
import { useGames } from '../hooks/useTrackerQueries';
import { GameCard } from '../components/GameCard';
import { EmptyState, ErrorState, GameCardSkeletonGrid } from '../components/States';

type BudgetCap = 'ALL' | 'FREE' | 'PHP500' | 'PHP1000' | 'USD10';

export function LowestPricesPage() {
  const [cap, setCap] = useState<BudgetCap>('ALL');

  const queryParams =
    cap === 'FREE'
      ? { freeOnly: true, sort: 'price_asc' as const }
      : cap === 'PHP500'
        ? { maxPrice: 500, maxPriceCurrency: 'PHP' as const, sort: 'price_asc' as const }
        : cap === 'PHP1000'
          ? { maxPrice: 1000, maxPriceCurrency: 'PHP' as const, sort: 'price_asc' as const }
          : cap === 'USD10'
            ? { maxPrice: 10, maxPriceCurrency: 'USD' as const, sort: 'price_asc' as const }
            : { sort: 'price_asc' as const };

  const { data, isLoading, isError, refetch } = useGames({ ...queryParams, page: 1, pageSize: 24 });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
            <TrendingDown className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Lowest Prices
            </h1>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
              Cheapest Nintendo Switch games ordered by lowest available price across US and PH.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'ALL', label: 'All Prices' },
              { id: 'FREE', label: 'Free' },
              { id: 'PHP500', label: 'Under ₱500' },
              { id: 'PHP1000', label: 'Under ₱1,000' },
              { id: 'USD10', label: 'Under $10' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setCap(opt.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                cap === opt.id
                  ? 'bg-[#e60012] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-[#262b38] dark:bg-[#151821] dark:text-slate-300'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <GameCardSkeletonGrid count={8} />
      ) : isError ? (
        <ErrorState message="Failed to load lowest priced games." onRetry={() => refetch()} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No games within this budget"
          description="Try selecting a higher price threshold to view more Switch titles."
          action={
            <button
              type="button"
              onClick={() => setCap('ALL')}
              className="rounded-lg bg-[#e60012] px-4 py-2 text-xs font-bold text-white"
            >
              Show All Prices
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {data.items.map((game) => (
            <GameCard key={game.id} game={game} />
          ))}
        </div>
      )}
    </div>
  );
}
