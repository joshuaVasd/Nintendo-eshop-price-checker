import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, History } from 'lucide-react';
import { useGames } from '../hooks/useTrackerQueries';
import { PriceHistoryChart } from '../components/PriceHistoryChart';
import { DealScoreBadge } from '../components/DealScoreBadge';
import { GameCoverImage } from '../components/GameCoverImage';
import { ErrorState } from '../components/States';

export function PriceHistoryPage() {
  const { data, isLoading, isError, refetch } = useGames({ page: 1, pageSize: 50, sort: 'title_asc' });
  const [selectedId, setSelectedId] = useState<string>('');

  if (isLoading) {
    return <div className="h-96 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />;
  }

  if (isError || !data) {
    return <ErrorState message="Unable to load tracked games for price history." onRetry={() => refetch()} />;
  }

  const activeGame = data.items.find((g) => g.id === selectedId) ?? data.items[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Price History &amp; Deal Score Explorer
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Inspect separate US and Philippine price timelines, compare current offers against
            all-time lows, and review historical deal scores.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="history-game-select" className="text-xs font-semibold text-slate-500">
            Select Game
          </label>
          <select
            id="history-game-select"
            value={activeGame?.id ?? ''}
            onChange={(e) => setSelectedId(e.target.value)}
            className="h-10 min-w-[260px] rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 dark:border-[#2c3344] dark:bg-[#151821] dark:text-white"
          >
            {data.items.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {activeGame && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-[#262b38] dark:bg-[#151821]">
            <div className="flex items-center gap-3.5">
              <GameCoverImage
                src={activeGame.coverImage}
                alt={activeGame.title}
                className="w-24 shrink-0 rounded-lg"
              />
              <div>
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-[#e60012]" />
                  <h2 className="font-bold text-slate-900 dark:text-white">{activeGame.title}</h2>
                </div>
                <div className="mt-1">
                  <DealScoreBadge evaluation={activeGame.dealEvaluation} showReason />
                </div>
              </div>
            </div>
            <Link
              to={`/games/${activeGame.id}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100 dark:border-[#2c3344] dark:bg-[#1b1f2b] dark:text-slate-100"
            >
              Open Full Game Details
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>

          <PriceHistoryChart
            key={activeGame.id}
            gameId={activeGame.id}
            initialRegion={activeGame.comparison.phAvailable ? 'PH' : 'US'}
            usAvailable={activeGame.comparison.usAvailable}
            phAvailable={activeGame.comparison.phAvailable}
          />
        </>
      )}
    </div>
  );
}
