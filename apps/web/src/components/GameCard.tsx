import { Link, useNavigate } from 'react-router-dom';
import type { GameSummary } from '@ns-price/shared';
import { Clock, Heart, Tag } from 'lucide-react';
import {
  formatCurrency,
  formatRelativeTime,
  formatSaleCountdown,
} from '../lib/format';
import { CheapestRegionBadge, DealScoreBadge } from './DealScoreBadge';
import { GameCoverImage } from './GameCoverImage';
import { useCurrentUser, useWishlist, useWishlistMutations } from '../hooks/useTrackerQueries';

interface GameCardProps {
  game: GameSummary;
  showConvertedUsd?: boolean;
}

export function GameCard({ game, showConvertedUsd = true }: GameCardProps) {
  const navigate = useNavigate();
  const { data: user } = useCurrentUser();
  const { data: wishlist = [] } = useWishlist();
  const { add, remove } = useWishlistMutations();
  const isWishlisted = wishlist.some((w) => w.gameId === game.id);

  const bestDiscount = Math.max(
    game.us?.discountPercentage ?? 0,
    game.ph?.discountPercentage ?? 0,
  );
  const saleEnd = game.ph?.saleEnd ?? game.us?.saleEnd ?? null;
  const countdown = formatSaleCountdown(saleEnd);

  const handleToggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      navigate('/login');
      return;
    }
    if (isWishlisted) {
      remove.mutate(game.id);
    } else {
      add.mutate(game.id);
    }
  };

  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition duration-150 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_6px_16px_rgba(16,24,40,0.08)] dark:border-[#262b38] dark:bg-[#151821] dark:hover:border-[#373f52] dark:hover:shadow-[0_6px_18px_rgba(0,0,0,0.35)]">
      <Link to={`/games/${game.id}`} className="relative block overflow-hidden bg-slate-900">
        <GameCoverImage
          src={game.coverImage}
          alt={game.title}
          imgClassName="transition duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute left-2 top-2 flex flex-wrap items-center gap-1">
          {bestDiscount > 0 && (
            <span className="inline-flex items-center gap-0.5 rounded bg-[#e60012] px-1.5 py-0.5 text-[11px] font-extrabold text-white shadow-sm tabular-nums">
              <Tag className="h-2.5 w-2.5" />-{bestDiscount}%
            </span>
          )}
          {(game.us?.isAtAllTimeLow || game.ph?.isAtAllTimeLow) && (
            <span className="rounded bg-emerald-600/95 px-1.5 py-0.5 text-[10px] font-bold text-white shadow-sm">
              ATL
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleToggleWishlist}
          aria-label={isWishlisted ? `Remove ${game.title} from wishlist` : `Add ${game.title} to wishlist`}
          aria-pressed={isWishlisted}
          className={`absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full backdrop-blur-sm transition ${
            isWishlisted
              ? 'bg-[#e60012] text-white shadow-sm'
              : 'bg-black/55 text-white hover:bg-black/80'
          }`}
        >
          <Heart className={`h-3.5 w-3.5 ${isWishlisted ? 'fill-current' : ''}`} />
        </button>
      </Link>

      <div className="flex flex-1 flex-col p-2.5">
        <Link
          to={`/games/${game.id}`}
          title={game.title}
          className="line-clamp-1 text-[13px] font-bold leading-snug text-slate-900 transition group-hover:text-[#e60012] dark:text-slate-100 dark:group-hover:text-[#ff4757]"
        >
          {game.title}
        </Link>

        <p className="mt-0.5 mb-2 truncate text-[11px] text-slate-500 dark:text-slate-400">
          {game.publisher}
          {game.genres.length > 0 ? ` · ${game.genres[0]}` : ''}
        </p>

        {/* Compact Regional Price Split: US (USD) vs PH (PHP) */}
        <div className="mb-2 grid grid-cols-2 gap-1.5">
          <div
            className={`min-w-0 rounded-md border px-2 py-1.5 ${
              game.comparison.cheapestRegion === 'US'
                ? 'border-blue-300 bg-blue-50/70 dark:border-blue-700/70 dark:bg-blue-950/35'
                : 'border-slate-200 bg-slate-50/70 dark:border-[#262b38] dark:bg-[#1b1f2b]'
            }`}
          >
            <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              <span>US</span>
              {game.us && game.us.discountPercentage > 0 && (
                <span className="font-bold text-[#e60012] dark:text-[#ff4757] tabular-nums">
                  -{game.us.discountPercentage}%
                </span>
              )}
            </div>
            {game.comparison.usAvailable && game.us ? (
              <>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-1 tabular-nums">
                  <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                    {formatCurrency(game.us.currentPrice, 'USD')}
                  </span>
                  {game.us.discountPercentage > 0 && (
                    <span className="text-[10px] text-slate-400 line-through">
                      {formatCurrency(game.us.originalPrice, 'USD')}
                    </span>
                  )}
                </div>
                {showConvertedUsd && game.comparison.usConvertedToPhp !== null && (
                  <p className="truncate text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                    ≈ {formatCurrency(game.comparison.usConvertedToPhp, 'PHP')}
                  </p>
                )}
              </>
            ) : (
              <p className="mt-0.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                Unlisted
              </p>
            )}
          </div>

          <div
            className={`min-w-0 rounded-md border px-2 py-1.5 ${
              game.comparison.cheapestRegion === 'PH'
                ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-700/70 dark:bg-emerald-950/35'
                : 'border-slate-200 bg-slate-50/70 dark:border-[#262b38] dark:bg-[#1b1f2b]'
            }`}
          >
            <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              <span>PH</span>
              {game.ph && game.ph.discountPercentage > 0 && (
                <span className="font-bold text-[#e60012] dark:text-[#ff4757] tabular-nums">
                  -{game.ph.discountPercentage}%
                </span>
              )}
            </div>
            {game.comparison.phAvailable && game.ph ? (
              <>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-1 tabular-nums">
                  <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                    {formatCurrency(game.ph.currentPrice, 'PHP')}
                  </span>
                  {game.ph.discountPercentage > 0 && (
                    <span className="text-[10px] text-slate-400 line-through">
                      {formatCurrency(game.ph.originalPrice, 'PHP')}
                    </span>
                  )}
                </div>
                {game.comparison.phConvertedToUsd !== null && (
                  <p className="truncate text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                    ≈ {formatCurrency(game.comparison.phConvertedToUsd, 'USD')}
                  </p>
                )}
              </>
            ) : (
              <p className="mt-0.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                Unlisted
              </p>
            )}
          </div>
        </div>

        <div className="mb-2 flex flex-wrap items-center gap-1">
          <CheapestRegionBadge comparison={game.comparison} compact />
          <DealScoreBadge evaluation={game.dealEvaluation} />
        </div>

        <div className="mt-auto flex items-center justify-between gap-1 border-t border-slate-100 pt-1.5 text-[10px] text-slate-500 dark:border-[#232836] dark:text-slate-400">
          <span className="inline-flex items-center gap-1 truncate tabular-nums">
            <Clock className="h-2.5 w-2.5 shrink-0" />
            {formatRelativeTime(game.lastUpdatedAt)}
          </span>
          {countdown && (
            <span className="shrink-0 font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
              {countdown}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
