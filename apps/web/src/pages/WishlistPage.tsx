import { Link } from 'react-router-dom';
import { BellPlus, Heart, Trash2 } from 'lucide-react';
import { useCurrentUser, useWishlist, useWishlistMutations } from '../hooks/useTrackerQueries';
import { CheapestRegionBadge, DealScoreBadge } from '../components/DealScoreBadge';
import { GameCoverImage } from '../components/GameCoverImage';
import { EmptyState, ErrorState } from '../components/States';
import { formatCurrency } from '../lib/format';

export function WishlistPage() {
  const { data: user, isLoading: authLoading } = useCurrentUser();
  const { data: items = [], isLoading, isError, refetch } = useWishlist();
  const { remove } = useWishlistMutations();

  if (!authLoading && !user) {
    return (
      <EmptyState
        title="Sign in to view your wishlist"
        description="Wishlists are private to your account and secured via HttpOnly server sessions."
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-xl bg-[#e60012]/10 text-[#e60012]">
            <Heart className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              My Wishlist
            </h1>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
              Monitor your saved Switch games and see instantly whether US or Philippines offers the better deal.
            </p>
          </div>
        </div>
        <Link
          to="/games"
          className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 dark:border-[#262b38] dark:bg-[#151821] dark:text-slate-100"
        >
          Browse More Games
        </Link>
      </div>

      {isLoading ? (
        <div className="h-48 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
      ) : isError ? (
        <ErrorState message="Failed to load wishlist." onRetry={() => refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Your wishlist is empty"
          description="Save Switch games from the dashboard or browse catalog to compare US vs PH prices in one place."
          action={
            <Link
              to="/games"
              className="rounded-lg bg-[#e60012] px-4 py-2 text-sm font-bold text-white hover:bg-[#c4000f]"
            >
              Explore Games
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {items.map(({ id, game }) => (
            <div
              key={id}
              className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 md:flex-row md:items-center dark:border-[#262b38] dark:bg-[#151821]"
            >
              <div className="flex items-center gap-4">
                <Link to={`/games/${game.id}`} className="w-32 shrink-0">
                  <GameCoverImage
                    src={game.coverImage}
                    alt={game.title}
                    className="rounded-lg"
                  />
                </Link>
                <div>
                  <Link
                    to={`/games/${game.id}`}
                    className="text-base font-bold text-slate-900 hover:text-[#e60012] dark:text-white dark:hover:text-[#ff4757]"
                  >
                    {game.title}
                  </Link>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <CheapestRegionBadge comparison={game.comparison} />
                    <DealScoreBadge evaluation={game.dealEvaluation} />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 md:justify-end">
                <div className="flex items-center gap-4 text-right tabular-nums">
                  <div>
                    <div className="text-[11px] font-semibold text-slate-500">US (USD)</div>
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {game.comparison.usAvailable
                        ? formatCurrency(game.us?.currentPrice, 'USD')
                        : 'Unlisted'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold text-slate-500">PH (PHP)</div>
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {game.comparison.phAvailable
                        ? formatCurrency(game.ph?.currentPrice, 'PHP')
                        : 'Unlisted'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    to={`/games/${game.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-[#2c3344] dark:bg-[#1b1f2b] dark:text-slate-200"
                  >
                    <BellPlus className="h-3.5 w-3.5" />
                    Set Alert
                  </Link>
                  <button
                    type="button"
                    onClick={() => remove.mutate(game.id)}
                    aria-label={`Remove ${game.title} from wishlist`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-[#2c3344] dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
