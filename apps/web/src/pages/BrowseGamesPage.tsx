import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { CurrencyCode, GameFilterParams, GameSortOption, RegionCode } from '@ns-price/shared';
import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { useGames } from '../hooks/useTrackerQueries';
import { GameCard } from '../components/GameCard';
import { EmptyState, ErrorState, GameCardSkeletonGrid } from '../components/States';

const GAME_GENRES = [
  'Action',
  'Adventure',
  'Fighting',
  'Indie',
  'Multiplayer',
  'Platformer',
  'Puzzle',
  'Racing',
  'RPG',
  'Shooter',
  'Simulation',
  'Sports',
  'Strategy',
];

const SORT_OPTIONS: Array<{ value: GameSortOption; label: string }> = [
  { value: 'price_asc', label: 'Price: Lowest to Highest' },
  { value: 'price_desc', label: 'Price: Highest to Lowest' },
  { value: 'discount_desc', label: 'Discount: Highest to Lowest' },
  { value: 'recently_updated', label: 'Recently Updated' },
  { value: 'title_asc', label: 'Alphabetical (A–Z)' },
  { value: 'price_diff_desc', label: 'Biggest Price Difference' },
  { value: 'cheapest_region', label: 'Cheapest Region (PH first)' },
];

export function BrowseGamesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);

  const q = searchParams.get('q') ?? '';
  const region = (searchParams.get('region') as RegionCode | 'ALL') ?? 'ALL';
  const discountedOnly = searchParams.get('discountedOnly') === 'true';
  const freeOnly = searchParams.get('freeOnly') === 'true';
  const availableInBoth = searchParams.get('availableInBoth') === 'true';
  const atHistoricalLow = searchParams.get('atHistoricalLow') === 'true';
  const genre = searchParams.get('genre') ?? 'ALL';
  const cheapestRegion = (searchParams.get('cheapestRegion') as RegionCode | 'ALL') ?? 'ALL';
  const maxPriceParam = searchParams.get('maxPrice');
  const maxPrice = maxPriceParam ? Number(maxPriceParam) : undefined;
  const maxPriceCurrency = (searchParams.get('maxPriceCurrency') as CurrencyCode) ?? 'PHP';
  const minDiscountParam = searchParams.get('minDiscount');
  const minDiscount = minDiscountParam ? Number(minDiscountParam) : undefined;
  const sort = (searchParams.get('sort') as GameSortOption) ?? 'discount_desc';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1'));

  const filterParams: GameFilterParams = useMemo(
    () => ({
      q,
      region,
      discountedOnly,
      freeOnly,
      maxPrice,
      maxPriceCurrency,
      minDiscount,
      genre,
      cheapestRegion,
      availableInBoth,
      atHistoricalLow,
      sort,
      page,
      pageSize: 16,
    }),
    [
      q,
      region,
      discountedOnly,
      freeOnly,
      maxPrice,
      maxPriceCurrency,
      minDiscount,
      genre,
      cheapestRegion,
      availableInBoth,
      atHistoricalLow,
      sort,
      page,
    ],
  );

  const { data, isLoading, isError, error, refetch } = useGames(filterParams);

  const updateParam = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([k, v]) => {
      if (v === null || v === '' || v === 'false' || v === 'ALL') {
        next.delete(k);
      } else {
        next.set(k, v);
      }
    });
    if (!('page' in updates)) {
      next.set('page', '1');
    }
    setSearchParams(next);
  };

  const resetAll = () => setSearchParams(new URLSearchParams());

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Browse All Switch Games
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Filter by region, active sales, historical lows, genre, and regional price advantages.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowFiltersMobile((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 lg:hidden dark:border-[#262b38] dark:bg-[#151821] dark:text-slate-200"
        >
          <SlidersHorizontal className="h-4 w-4" />
          {showFiltersMobile ? 'Hide Filters' : 'Filters'}
        </button>
      </div>

      {/* Search + Sort Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-[#262b38] dark:bg-[#151821]">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => updateParam({ q: e.target.value })}
            placeholder="Search by title, publisher, or genre..."
            aria-label="Search games"
            className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#e60012] focus:bg-white focus:outline-none dark:border-[#2c3344] dark:bg-[#1b1f2b] dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-[#ff4757] dark:focus:bg-[#232836]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="sort-games" className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Sort by
          </label>
          <select
            id="sort-games"
            value={sort}
            onChange={(e) => updateParam({ sort: e.target.value })}
            className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 py-0 text-sm font-medium leading-normal text-slate-800 focus:border-[#e60012] focus:outline-none dark:border-[#2c3344] dark:bg-[#1b1f2b] dark:text-slate-100"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[225px_minmax(0,1fr)]">
        {/* Filter Sidebar */}
        <aside
          className={`${
            showFiltersMobile ? 'block' : 'hidden'
          } h-fit space-y-5 rounded-xl border border-slate-200 bg-white p-4 lg:block dark:border-[#262b38] dark:bg-[#151821]`}
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-[#262b38]">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Filters</h2>
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#e60012] hover:underline dark:text-[#ff4757]"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>

          {/* Region Filter */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Store Region Availability
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(['ALL', 'US', 'PH'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => updateParam({ region: r })}
                  className={`rounded-lg border px-2 py-1.5 text-xs font-semibold transition ${
                    region === r
                      ? 'border-[#e60012] bg-[#e60012] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-[#2c3344] dark:bg-[#1b1f2b] dark:text-slate-300'
                  }`}
                >
                  {r === 'ALL' ? 'All' : r}
                </button>
              ))}
            </div>
          </div>

          {/* Cheapest Region */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Cheapest Region
            </label>
            <select
              value={cheapestRegion}
              onChange={(e) => updateParam({ cheapestRegion: e.target.value })}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium dark:border-[#2c3344] dark:bg-[#1b1f2b]"
            >
              <option value="ALL">Any Region</option>
              <option value="PH">Cheaper in Philippines (PHP)</option>
              <option value="US">Cheaper in United States (USD)</option>
            </select>
          </div>

          {/* Checkboxes */}
          <div className="space-y-2.5">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={discountedOnly}
                onChange={(e) => updateParam({ discountedOnly: String(e.target.checked) })}
                className="h-4 w-4 accent-[#e60012]"
              />
              Currently discounted
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={freeOnly}
                onChange={(e) => updateParam({ freeOnly: String(e.target.checked) })}
                className="h-4 w-4 accent-[#e60012]"
              />
              Free games only
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={availableInBoth}
                onChange={(e) => updateParam({ availableInBoth: String(e.target.checked) })}
                className="h-4 w-4 accent-[#e60012]"
              />
              Available in both US &amp; PH
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={atHistoricalLow}
                onChange={(e) => updateParam({ atHistoricalLow: String(e.target.checked) })}
                className="h-4 w-4 accent-[#e60012]"
              />
              At historical lowest price
            </label>
          </div>

          {/* Max Price */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Games Under Price
            </label>
            <div className="flex gap-1.5">
              <select
                value={maxPriceCurrency}
                onChange={(e) => updateParam({ maxPriceCurrency: e.target.value })}
                aria-label="Max price currency"
                className="h-9 w-22 shrink-0 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-2 py-0 text-xs font-semibold leading-normal dark:border-[#2c3344] dark:bg-[#1b1f2b]"
              >
                <option value="PHP">₱ PHP</option>
                <option value="USD">$ USD</option>
              </select>
              <input
                type="number"
                min={0}
                step={maxPriceCurrency === 'USD' ? 5 : 100}
                value={maxPriceParam ?? ''}
                onChange={(e) => updateParam({ maxPrice: e.target.value })}
                placeholder={maxPriceCurrency === 'USD' ? 'e.g. 20' : 'e.g. 1000'}
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 placeholder:text-slate-400 tabular-nums dark:border-[#2c3344] dark:bg-[#1b1f2b] dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:bg-[#232836]"
              />
            </div>
          </div>

          {/* Minimum Discount */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Minimum Discount %
            </label>
            <select
              value={minDiscountParam ?? ''}
              onChange={(e) => updateParam({ minDiscount: e.target.value })}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium dark:border-[#2c3344] dark:bg-[#1b1f2b]"
            >
              <option value="">Any discount</option>
              <option value="20">20% or more</option>
              <option value="30">30% or more</option>
              <option value="50">50% or more</option>
              <option value="70">70% or more</option>
            </select>
          </div>

          {/* Genre */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Genre
            </label>
            <select
              value={genre}
              onChange={(e) => updateParam({ genre: e.target.value })}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium dark:border-[#2c3344] dark:bg-[#1b1f2b]"
            >
              <option value="ALL">All genres</option>
              {GAME_GENRES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          {/* Quick Presets */}
          <div className="border-t border-slate-100 pt-3 dark:border-[#262b38]">
            <div className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              Quick Presets
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => updateParam({ sort: 'price_asc', freeOnly: 'false' })}
                className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-[#1b1f2b] dark:text-slate-300"
              >
                Lowest Price
              </button>
              <button
                type="button"
                onClick={() => updateParam({ sort: 'discount_desc', discountedOnly: 'true' })}
                className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-[#1b1f2b] dark:text-slate-300"
              >
                Biggest Discount
              </button>
            </div>
          </div>
        </aside>

        {/* Results Grid */}
        <div className="min-w-0 space-y-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            <span>
              Showing <strong>{data?.items.length ?? 0}</strong> of <strong>{data?.total ?? 0}</strong>{' '}
              tracked games
            </span>
            <span>
              Page {data?.page ?? 1} of {data?.totalPages ?? 1}
            </span>
          </div>

          {isLoading ? (
            <GameCardSkeletonGrid count={6} />
          ) : isError ? (
            <ErrorState
              message={error instanceof Error ? error.message : 'Failed to fetch games.'}
              onRetry={() => refetch()}
            />
          ) : !data || data.items.length === 0 ? (
            <EmptyState
              title="No matching games found"
              description="Try clearing one or more filters or broadening your search query."
              action={
                <button
                  type="button"
                  onClick={resetAll}
                  className="rounded-lg bg-[#e60012] px-4 py-2 text-sm font-bold text-white hover:bg-[#c4000f]"
                >
                  Clear All Filters
                </button>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
                {data.items.map((game) => (
                  <GameCard key={game.id} game={game} />
                ))}
              </div>

              {/* Pagination */}
              {data.totalPages > 1 && (
                <nav
                  aria-label="Pagination"
                  className="flex items-center justify-center gap-2 pt-4"
                >
                  <button
                    type="button"
                    disabled={data.page <= 1}
                    onClick={() => updateParam({ page: String(data.page - 1) })}
                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40 dark:border-[#262b38] dark:bg-[#151821] dark:text-slate-300"
                  >
                    Previous
                  </button>
                  {Array.from({ length: data.totalPages }).map((_, i) => {
                    const p = i + 1;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => updateParam({ page: String(p) })}
                        className={`h-8 w-8 rounded-lg text-xs font-bold tabular-nums ${
                          p === data.page
                            ? 'bg-[#e60012] text-white'
                            : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-[#262b38] dark:bg-[#151821] dark:text-slate-300'
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    disabled={data.page >= data.totalPages}
                    onClick={() => updateParam({ page: String(data.page + 1) })}
                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40 dark:border-[#262b38] dark:bg-[#151821] dark:text-slate-300"
                  >
                    Next
                  </button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
