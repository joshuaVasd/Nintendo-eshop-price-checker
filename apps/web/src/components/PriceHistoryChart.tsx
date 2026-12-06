import { useState } from 'react';
import type { HistoryRange, RegionCode } from '@ns-price/shared';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, TrendingDown } from 'lucide-react';
import { usePriceHistory } from '../hooks/useTrackerQueries';
import { formatCurrency, formatShortDate } from '../lib/format';
import { useTheme } from '../hooks/ThemeContext';

const RANGES: Array<{ value: HistoryRange; label: string }> = [
  { value: '7d', label: '7D' },
  { value: '30d', label: '30D' },
  { value: '3m', label: '3M' },
  { value: '6m', label: '6M' },
  { value: '1y', label: '1Y' },
  { value: 'all', label: 'All' },
];

interface PriceHistoryChartProps {
  gameId: string;
  initialRegion?: RegionCode;
  usAvailable?: boolean;
  phAvailable?: boolean;
}

export function PriceHistoryChart({
  gameId,
  initialRegion = 'PH',
  usAvailable = true,
  phAvailable = true,
}: PriceHistoryChartProps) {
  const [region, setRegion] = useState<RegionCode>(
    initialRegion === 'PH' && !phAvailable && usAvailable ? 'US' : initialRegion,
  );
  const [range, setRange] = useState<HistoryRange>('all');
  const { theme } = useTheme();

  const { data, isLoading } = usePriceHistory(gameId, region, range);
  const currency = region === 'US' ? 'USD' : 'PHP';

  const chartData =
    data?.points.map((pt) => ({
      date: formatShortDate(pt.recordedAt),
      rawDate: pt.recordedAt,
      price: pt.price,
      originalPrice: pt.originalPrice,
      discountPercentage: pt.discountPercentage,
    })) ?? [];

  const isDark = theme === 'dark';
  const strokeColor = region === 'PH' ? '#10b981' : '#3b82f6';
  const gridColor = isDark ? '#262b38' : '#e5e7eb';
  const axisColor = isDark ? '#9ba3b5' : '#64748b';

  const currentVsLowDelta =
    data?.currentPrice !== null &&
    data?.currentPrice !== undefined &&
    data?.historicalLowest !== null &&
    data?.historicalLowest !== undefined
      ? data.currentPrice - data.historicalLowest
      : null;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#262b38] dark:bg-[#151821]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Price History ({region === 'US' ? 'United States · USD' : 'Philippines · PHP'})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {data?.isDemoData
              ? 'DEMO DATA sample timeline — real collected price records will populate in Stage 4.'
              : data?.trackingStartedAt
                ? `Tracked since ${formatShortDate(data.trackingStartedAt)}`
                : 'Historical tracking records collected by backend jobs.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Region Switcher */}
          <div
            role="tablist"
            aria-label="Select region for price history"
            className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-[#2c3344] dark:bg-[#1b1f2b]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={region === 'US'}
              onClick={() => setRegion('US')}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                region === 'US'
                  ? 'bg-white text-blue-700 shadow-xs dark:bg-[#2a3142] dark:text-blue-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              US (USD)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={region === 'PH'}
              onClick={() => setRegion('PH')}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                region === 'PH'
                  ? 'bg-white text-emerald-700 shadow-xs dark:bg-[#2a3142] dark:text-emerald-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              PH (PHP)
            </button>
          </div>

          {/* Range Filter */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-[#2c3344] dark:bg-[#1b1f2b]">
            {RANGES.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => setRange(r.value)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  range === r.value
                    ? 'bg-[#e60012] text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Historical Stats Row */}
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-[#262b38] dark:bg-[#1b1f2b]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Current {region} Price
          </div>
          <div className="mt-0.5 text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
            {formatCurrency(data?.currentPrice, currency)}
          </div>
        </div>

        <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/50 px-3.5 py-2.5 dark:border-emerald-900/50 dark:bg-emerald-950/25">
          <div className="flex items-center justify-between text-xs font-medium text-emerald-800 dark:text-emerald-300">
            <span>All-Time Lowest</span>
            <TrendingDown className="h-3.5 w-3.5" />
          </div>
          <div className="mt-0.5 flex items-baseline gap-2 tabular-nums">
            <span className="text-lg font-extrabold text-emerald-900 dark:text-emerald-200">
              {formatCurrency(data?.historicalLowest, currency)}
            </span>
            {currentVsLowDelta !== null && (
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {currentVsLowDelta <= 0
                  ? 'Matches lowest'
                  : `+${formatCurrency(currentVsLowDelta, currency)} above low`}
              </span>
            )}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-[#262b38] dark:bg-[#1b1f2b]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Historical Highest
          </div>
          <div className="mt-0.5 text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
            {formatCurrency(data?.historicalHighest, currency)}
          </div>
        </div>
      </div>

      {/* Limited History Warning */}
      {data?.hasLimitedHistory && (
        <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/35 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <strong className="font-semibold">Limited historical records:</strong> Tracking for this
            title in {region} has fewer than 3 recorded price snapshots. Trend insights and deal
            scores become active once additional scheduled checks are recorded.
          </div>
        </div>
      )}

      {/* Chart Canvas */}
      {isLoading ? (
        <div className="h-64 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/60" />
      ) : chartData.length === 0 ? (
        <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-slate-200 text-sm text-slate-500 dark:border-[#2c3344] dark:text-slate-400">
          No recorded {region} price history available for this listing yet.
        </div>
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
              <defs>
                <linearGradient id={`priceFill-${region}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={strokeColor} stopOpacity={0.25} />
                  <stop offset="95%" stopColor={strokeColor} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fill: axisColor, fontSize: 12 }}
                tickLine={false}
                axisLine={{ stroke: gridColor }}
              />
              <YAxis
                tick={{ fill: axisColor, fontSize: 12 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v: number) =>
                  currency === 'USD' ? `$${v}` : `₱${v.toLocaleString()}`
                }
                width={68}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: isDark ? '#151821' : '#ffffff',
                  borderColor: isDark ? '#2c3344' : '#e2e5ec',
                  borderRadius: '10px',
                  fontSize: '12px',
                  color: isDark ? '#f4f6fa' : '#111318',
                }}
                formatter={(value: number) => [formatCurrency(value, currency), `${region} Price`]}
              />
              {data?.historicalLowest !== null && data?.historicalLowest !== undefined && (
                <ReferenceLine
                  y={data.historicalLowest}
                  stroke="#10b981"
                  strokeDasharray="4 4"
                  label={{
                    value: `Low: ${formatCurrency(data.historicalLowest, currency)}`,
                    position: 'insideBottomRight',
                    fill: '#10b981',
                    fontSize: 11,
                  }}
                />
              )}
              <Area
                type="stepAfter"
                dataKey="price"
                stroke={strokeColor}
                strokeWidth={2.5}
                fill={`url(#priceFill-${region})`}
                activeDot={{ r: 5, strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
