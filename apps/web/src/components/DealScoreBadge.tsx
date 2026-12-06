import type { DealEvaluation, RegionalComparisonResult } from '@ns-price/shared';
import { CheckCircle2, Info } from 'lucide-react';
import { getDealScoreStyles } from '../lib/format';

export function DealScoreBadge({
  evaluation,
  showReason = false,
}: {
  evaluation: DealEvaluation;
  showReason?: boolean;
}) {
  const styles = getDealScoreStyles(evaluation.classification);

  return (
    <div className="inline-flex flex-col gap-1">
      <span
        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold ${styles.badge}`}
        title={evaluation.reason}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} />
        {evaluation.label}
      </span>
      {showReason && (
        <p className="text-xs text-slate-600 dark:text-slate-400">{evaluation.reason}</p>
      )}
    </div>
  );
}

export function CheapestRegionBadge({
  comparison,
  compact = false,
}: {
  comparison: RegionalComparisonResult;
  compact?: boolean;
}) {
  if (!comparison.cheapestRegion) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
        <Info className="h-3 w-3" />
        Unavailable
      </span>
    );
  }

  if (comparison.cheapestRegion === 'EQUAL') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
        Same price in US &amp; PH
      </span>
    );
  }

  if (!comparison.availableInBoth) {
    const onlyRegion = comparison.cheapestRegion;
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ${
          onlyRegion === 'US'
            ? 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-800/70 dark:bg-blue-950/60 dark:text-blue-300'
            : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300'
        }`}
      >
        {onlyRegion} Only
      </span>
    );
  }

  const isPh = comparison.cheapestRegion === 'PH';
  const savingsText =
    comparison.savingsPercentage && comparison.savingsPercentage > 0
      ? ` · Save ${comparison.savingsPercentage}%`
      : '';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold tabular-nums ${
        isPh
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300'
          : 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-800/70 dark:bg-blue-950/60 dark:text-blue-300'
      }`}
    >
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
      {compact
        ? `Cheaper in ${comparison.cheapestRegion}`
        : `Cheaper in ${isPh ? 'PH' : 'US'}${savingsText}`}
    </span>
  );
}
