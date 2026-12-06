import { useState } from 'react';
import type { RegionCode } from '@ns-price/shared';
import { Flame } from 'lucide-react';
import { useGames } from '../hooks/useTrackerQueries';
import { GameCard } from '../components/GameCard';
import { EmptyState, ErrorState, GameCardSkeletonGrid } from '../components/States';

export function BiggestDiscountsPage() {
  const [minDiscount, setMinDiscount] = useState<number>(20);
  const [region, setRegion] = useState<RegionCode | 'ALL'>('ALL');

  const { data, isLoading, isError, refetch } = useGames({
    discountedOnly: true,
    minDiscount,
    region,
    sort: 'discount_desc',
    page: 1,
    pageSize: 24,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-xl bg-[#e60012]/10 text-[#e60012]">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Biggest Discounts
            </h1>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
              Ranked by highest active discount percentage across US and Philippines eShop listings.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[10, 20, 30, 50, 70].map((pct) => (
            <button
              key={pct}
              type="button"
              onClick={() => setMinDiscount(pct)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold tabular-nums transition ${
                minDiscount === pct
                  ? 'bg-[#e60012] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-[#262b38] dark:bg-[#151821] dark:text-slate-300'
              }`}
            >
              {pct}%+ Off
            </button>
          ))}
          <select
            value={region}
            onChange={(e) => setRegion(e.target.value as RegionCode | 'ALL')}
            aria-label="Filter by region"
            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold dark:border-[#262b38] dark:bg-[#151821]"
          >
            <option value="ALL">US &amp; PH</option>
            <option value="PH">PH Available</option>
            <option value="US">US Available</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <GameCardSkeletonGrid count={8} />
      ) : isError ? (
        <ErrorState message="Failed to load biggest discounts." onRetry={() => refetch()} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title={`No games found at ${minDiscount}%+ off`}
          description="Try lowering the minimum discount threshold."
          action={
            <button
              type="button"
              onClick={() => setMinDiscount(10)}
              className="rounded-lg bg-[#e60012] px-4 py-2 text-xs font-bold text-white"
            >
              Show 10%+ Discounts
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
