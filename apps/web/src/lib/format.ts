import type { CurrencyCode, DealScoreClassification, RegionCode } from '@ns-price/shared';
import { formatCurrency } from '@ns-price/shared';

export { formatCurrency };

export function formatRelativeTime(isoDate: string): string {
  const date = new Date(isoDate);
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatShortDate(isoDate: string | null): string {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatSaleCountdown(saleEndIso: string | null): string | null {
  if (!saleEndIso) return null;
  const end = new Date(saleEndIso);
  const diffMs = end.getTime() - Date.now();
  if (diffMs <= 0) return 'Sale ended';
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  if (days > 0) return `${days}d ${hours}h left`;
  return `${Math.max(1, hours)}h left`;
}

export function getRegionLabel(region: RegionCode): string {
  return region === 'US' ? 'United States' : 'Philippines';
}

export function getRegionCurrency(region: RegionCode): CurrencyCode {
  return region === 'US' ? 'USD' : 'PHP';
}

export function getDealScoreStyles(classification: DealScoreClassification): {
  badge: string;
  dot: string;
} {
  switch (classification) {
    case 'EXCELLENT_DEAL':
      return {
        badge:
          'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
        dot: 'bg-emerald-500',
      };
    case 'GOOD_DEAL':
      return {
        badge:
          'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/70',
        dot: 'bg-sky-500',
      };
    case 'AVERAGE_DISCOUNT':
      return {
        badge:
          'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
        dot: 'bg-amber-500',
      };
    case 'NOT_A_GOOD_DEAL':
      return {
        badge:
          'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70',
        dot: 'bg-rose-500',
      };
    default:
      return {
        badge:
          'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700',
        dot: 'bg-slate-400',
      };
  }
}
