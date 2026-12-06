import { Link } from 'react-router-dom';
import { Bell, CheckCheck, Circle } from 'lucide-react';
import { useCurrentUser, useNotificationMutations, useNotifications } from '../hooks/useTrackerQueries';
import { EmptyState, ErrorState } from '../components/States';
import { formatRelativeTime } from '../lib/format';

export function NotificationsPage() {
  const { data: user, isLoading: authLoading } = useCurrentUser();
  const { data: notifications = [], isLoading, isError, refetch } = useNotifications();
  const { markRead, markAllRead } = useNotificationMutations();

  if (!authLoading && !user) {
    return (
      <EmptyState
        title="Sign in to view notifications"
        description="Price drop alerts and discount notifications are private to your signed-in account."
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

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-xl bg-[#e60012]/10 text-[#e60012]">
            <Bell className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Notifications
            </h1>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
              In-app price drop alerts, target price triggers, and new regional discount updates.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => markAllRead.mutate()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 dark:border-[#262b38] dark:bg-[#151821] dark:text-slate-100"
            >
              <CheckCheck className="h-4 w-4 text-emerald-600" />
              Mark all read ({unreadCount})
            </button>
          )}
          <Link
            to="/settings"
            className="rounded-lg bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 dark:bg-[#1b1f2b] dark:text-slate-200"
          >
            Notification Preferences
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="h-48 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
      ) : isError ? (
        <ErrorState message="Failed to load notifications." onRetry={() => refetch()} />
      ) : notifications.length === 0 ? (
        <EmptyState
          title="No notifications yet"
          description="When a wishlisted game goes on sale or hits your target price, alerts will appear here."
        />
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-center ${
                n.isRead
                  ? 'border-slate-200 bg-white dark:border-[#262b38] dark:bg-[#151821]'
                  : 'border-[#e60012]/30 bg-rose-50/40 dark:border-[#e60012]/40 dark:bg-[#e60012]/10'
              }`}
            >
              <div className="flex items-start gap-3">
                {!n.isRead && (
                  <Circle className="mt-1.5 h-2.5 w-2.5 shrink-0 fill-[#e60012] text-[#e60012]" />
                )}
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">{n.title}</h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {n.message}
                  </p>
                  <p className="mt-1.5 text-[11px] text-slate-400 tabular-nums">
                    {formatRelativeTime(n.createdAt)}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {n.gameId && (
                  <Link
                    to={`/games/${n.gameId}`}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#2c3344] dark:bg-[#1b1f2b] dark:text-slate-200"
                  >
                    View Game
                  </Link>
                )}
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markRead.mutate(n.id)}
                    className="rounded-lg bg-[#e60012] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#c4000f]"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
