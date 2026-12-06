import type { GameSummary } from '@ns-price/shared';
import { ArrowRightLeft, CheckCircle2, ExternalLink, Info } from 'lucide-react';
import { formatCurrency, formatSaleCountdown } from '../lib/format';
import { CheapestRegionBadge } from './DealScoreBadge';

interface RegionalComparisonCardProps {
  game: GameSummary;
  showConverted: boolean;
  onToggleConverted?: () => void;
}

export function RegionalComparisonCard({
  game,
  showConverted,
  onToggleConverted,
}: RegionalComparisonCardProps) {
  const { comparison, us, ph } = game;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#262b38] dark:bg-[#151821]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Regional Price Comparison (US vs. Philippines)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Actual regional store prices are always preserved. Reference FX: 1 USD = ₱
            {comparison.exchangeRateUsed.toFixed(2)}
            {game.isDemoData ? ' (DEMO DATA)' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CheapestRegionBadge comparison={comparison} />
          {onToggleConverted && (
            <button
              type="button"
              onClick={onToggleConverted}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-[#2e3547] dark:bg-[#1b1f2b] dark:text-slate-200 dark:hover:bg-[#232836]"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              {showConverted ? 'Hide Converted Values' : 'Show USD ↔ PHP Conversion'}
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[540px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-[#262b38] dark:text-slate-400">
              <th className="py-2.5 pr-4">Region</th>
              <th className="px-3 py-2.5">Availability</th>
              <th className="px-3 py-2.5 text-right">Original Store Price</th>
              <th className="px-3 py-2.5 text-right">Current Store Price</th>
              <th className="px-3 py-2.5 text-right">Discount</th>
              {showConverted && (
                <th className="pl-3 py-2.5 text-right">Converted Equivalent</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-[#232836]">
            {/* US Row */}
            <tr
              className={
                comparison.cheapestRegion === 'US'
                  ? 'bg-blue-50/50 dark:bg-blue-950/20'
                  : ''
              }
            >
              <td className="py-3.5 pr-4">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-6 w-8 items-center justify-center rounded bg-blue-100 text-[11px] font-bold text-blue-800 dark:bg-blue-900/60 dark:text-blue-200">
                    US
                  </span>
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      United States
                    </div>
                    {us?.saleEnd && (
                      <div className="text-[11px] text-amber-700 dark:text-amber-400">
                        Sale ends in {formatSaleCountdown(us.saleEnd)}
                      </div>
                    )}
                  </div>
                </div>
              </td>
              <td className="px-3 py-3.5">
                {comparison.usAvailable ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Available
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
                    <Info className="h-3.5 w-3.5" />
                    {us?.availabilityStatus ?? 'Unlisted'}
                  </span>
                )}
              </td>
              <td className="px-3 py-3.5 text-right text-slate-500 dark:text-slate-400 tabular-nums">
                {comparison.usAvailable && us
                  ? formatCurrency(us.originalPrice, 'USD')
                  : '—'}
              </td>
              <td className="px-3 py-3.5 text-right font-bold text-slate-900 dark:text-white tabular-nums">
                {comparison.usAvailable && us
                  ? formatCurrency(us.currentPrice, 'USD')
                  : 'Unavailable'}
              </td>
              <td className="px-3 py-3.5 text-right tabular-nums">
                {us && us.discountPercentage > 0 ? (
                  <span className="rounded bg-[#e60012] px-1.5 py-0.5 text-xs font-bold text-white">
                    -{us.discountPercentage}%
                  </span>
                ) : (
                  <span className="text-xs text-slate-400">0%</span>
                )}
              </td>
              {showConverted && (
                <td className="pl-3 py-3.5 text-right text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                  {comparison.usConvertedToPhp !== null ? (
                    <span>
                      ≈ {formatCurrency(comparison.usConvertedToPhp, 'PHP')}
                      <span className="ml-1 text-[10px] text-slate-400">(est.)</span>
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
              )}
            </tr>

            {/* PH Row */}
            <tr
              className={
                comparison.cheapestRegion === 'PH'
                  ? 'bg-emerald-50/50 dark:bg-emerald-950/20'
                  : ''
              }
            >
              <td className="py-3.5 pr-4">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-6 w-8 items-center justify-center rounded bg-emerald-100 text-[11px] font-bold text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200">
                    PH
                  </span>
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      Philippines
                    </div>
                    {ph?.saleEnd && (
                      <div className="text-[11px] text-amber-700 dark:text-amber-400">
                        Sale ends in {formatSaleCountdown(ph.saleEnd)}
                      </div>
                    )}
                  </div>
                </div>
              </td>
              <td className="px-3 py-3.5">
                {comparison.phAvailable ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Available
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
                    <Info className="h-3.5 w-3.5" />
                    {ph?.availabilityStatus ?? 'Unlisted'}
                  </span>
                )}
              </td>
              <td className="px-3 py-3.5 text-right text-slate-500 dark:text-slate-400 tabular-nums">
                {comparison.phAvailable && ph
                  ? formatCurrency(ph.originalPrice, 'PHP')
                  : '—'}
              </td>
              <td className="px-3 py-3.5 text-right font-bold text-slate-900 dark:text-white tabular-nums">
                {comparison.phAvailable && ph
                  ? formatCurrency(ph.currentPrice, 'PHP')
                  : 'Unavailable'}
              </td>
              <td className="px-3 py-3.5 text-right tabular-nums">
                {ph && ph.discountPercentage > 0 ? (
                  <span className="rounded bg-[#e60012] px-1.5 py-0.5 text-xs font-bold text-white">
                    -{ph.discountPercentage}%
                  </span>
                ) : (
                  <span className="text-xs text-slate-400">0%</span>
                )}
              </td>
              {showConverted && (
                <td className="pl-3 py-3.5 text-right text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                  {comparison.phConvertedToUsd !== null ? (
                    <span>
                      ≈ {formatCurrency(comparison.phConvertedToUsd, 'USD')}
                      <span className="ml-1 text-[10px] text-slate-400">(est.)</span>
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
              )}
            </tr>
          </tbody>
        </table>
      </div>

      {/* Summary Verdict Banner */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 px-4 py-3 text-sm dark:bg-[#1b1f2b]">
        {comparison.availableInBoth ? (
          comparison.cheapestRegion === 'EQUAL' ? (
            <p className="text-slate-700 dark:text-slate-300">
              Prices are effectively equivalent between the United States and Philippines stores at the current exchange rate.
            </p>
          ) : (
            <p className="text-slate-800 dark:text-slate-200 tabular-nums">
              <strong className="font-bold">
                {comparison.cheapestRegion === 'PH' ? 'Philippines (PHP)' : 'United States (USD)'}
              </strong>{' '}
              is cheaper by{' '}
              <strong className="text-emerald-700 dark:text-emerald-400">
                {formatCurrency(comparison.savingsPhp, 'PHP')}
              </strong>{' '}
              ({formatCurrency(comparison.savingsUsd, 'USD')} · {comparison.savingsPercentage}% less).
            </p>
          )
        ) : (
          <p className="text-slate-600 dark:text-slate-400">
            This title is currently listed in only one of the two tracked regions (
            {comparison.usAvailable ? 'United States' : comparison.phAvailable ? 'Philippines' : 'neither'}).
          </p>
        )}

        <div className="flex items-center gap-3 text-xs">
          {us?.storeUrl && (
            <a
              href={us.storeUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline dark:text-blue-400"
            >
              US eShop <ExternalLink className="h-3 w-3" />
            </a>
          )}
          {ph?.storeUrl && (
            <a
              href={ph.storeUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
            >
              PH eShop <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
