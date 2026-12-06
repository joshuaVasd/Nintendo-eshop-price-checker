import type {
  CurrencyCode,
  DealEvaluation,
  DealScoreClassification,
  RegionalComparisonResult,
  RegionalPriceSnapshot,
} from './types.js';

export const MIN_HISTORY_POINTS_FOR_DEAL_SCORE = 3;

export function roundCurrency(value: number, currency: CurrencyCode): number {
  if (currency === 'PHP') {
    return Math.round(value * 100) / 100;
  }
  return Math.round(value * 100) / 100;
}

export function formatCurrency(value: number | null | undefined, currency: CurrencyCode): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'N/A';
  }
  if (value === 0) {
    return 'Free';
  }
  if (currency === 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  }
  const hasDecimals = Math.abs(value - Math.round(value)) > 0.005;
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(value);
}

export function computeDiscountPercentage(
  originalPrice: number | null,
  currentPrice: number | null,
): number {
  if (
    originalPrice === null ||
    currentPrice === null ||
    originalPrice <= 0 ||
    currentPrice >= originalPrice
  ) {
    return 0;
  }
  return Math.round(((originalPrice - currentPrice) / originalPrice) * 100);
}

/**
 * Authoritative regional price comparison between US (USD) and PH (PHP).
 * Preserves original regional store prices and computes converted equivalents separately.
 */
export function compareRegionalPrices(
  us: RegionalPriceSnapshot | null,
  ph: RegionalPriceSnapshot | null,
  usdToPhpRate: number,
  exchangeRateRecordedAt: string,
): RegionalComparisonResult {
  const usAvailable = Boolean(
    us &&
      (us.availabilityStatus === 'AVAILABLE' ||
        us.availabilityStatus === 'FREE' ||
        us.availabilityStatus === 'PREORDER') &&
      us.currentPrice !== null,
  );
  const phAvailable = Boolean(
    ph &&
      (ph.availabilityStatus === 'AVAILABLE' ||
        ph.availabilityStatus === 'FREE' ||
        ph.availabilityStatus === 'PREORDER') &&
      ph.currentPrice !== null,
  );

  const usPriceUsd = usAvailable && us ? us.currentPrice : null;
  const phPricePhp = phAvailable && ph ? ph.currentPrice : null;

  const usConvertedToPhp =
    usPriceUsd !== null ? roundCurrency(usPriceUsd * usdToPhpRate, 'PHP') : null;
  const phConvertedToUsd =
    phPricePhp !== null && usdToPhpRate > 0
      ? roundCurrency(phPricePhp / usdToPhpRate, 'USD')
      : null;

  if (!usAvailable && !phAvailable) {
    return {
      cheapestRegion: null,
      usAvailable: false,
      phAvailable: false,
      availableInBoth: false,
      usPriceUsd: null,
      phPricePhp: null,
      usConvertedToPhp: null,
      phConvertedToUsd: null,
      savingsPhp: null,
      savingsUsd: null,
      savingsPercentage: null,
      exchangeRateUsed: usdToPhpRate,
      exchangeRateRecordedAt,
    };
  }

  if (usAvailable && !phAvailable) {
    return {
      cheapestRegion: 'US',
      usAvailable: true,
      phAvailable: false,
      availableInBoth: false,
      usPriceUsd,
      phPricePhp: null,
      usConvertedToPhp,
      phConvertedToUsd: null,
      savingsPhp: null,
      savingsUsd: null,
      savingsPercentage: null,
      exchangeRateUsed: usdToPhpRate,
      exchangeRateRecordedAt,
    };
  }

  if (!usAvailable && phAvailable) {
    return {
      cheapestRegion: 'PH',
      usAvailable: false,
      phAvailable: true,
      availableInBoth: false,
      usPriceUsd: null,
      phPricePhp,
      usConvertedToPhp: null,
      phConvertedToUsd,
      savingsPhp: null,
      savingsUsd: null,
      savingsPercentage: null,
      exchangeRateUsed: usdToPhpRate,
      exchangeRateRecordedAt,
    };
  }

  // Both regions available
  const usPhp = usConvertedToPhp!;
  const phPhp = phPricePhp!;
  const diffPhp = Math.abs(usPhp - phPhp);
  const higherPhp = Math.max(usPhp, phPhp);

  if (diffPhp < 1) {
    return {
      cheapestRegion: 'EQUAL',
      usAvailable: true,
      phAvailable: true,
      availableInBoth: true,
      usPriceUsd,
      phPricePhp,
      usConvertedToPhp,
      phConvertedToUsd,
      savingsPhp: 0,
      savingsUsd: 0,
      savingsPercentage: 0,
      exchangeRateUsed: usdToPhpRate,
      exchangeRateRecordedAt,
    };
  }

  const cheapestRegion = phPhp < usPhp ? 'PH' : 'US';
  const savingsPhp = roundCurrency(diffPhp, 'PHP');
  const savingsUsd = roundCurrency(diffPhp / usdToPhpRate, 'USD');
  const savingsPercentage = higherPhp > 0 ? Math.round((diffPhp / higherPhp) * 1000) / 10 : 0;

  return {
    cheapestRegion,
    usAvailable: true,
    phAvailable: true,
    availableInBoth: true,
    usPriceUsd,
    phPricePhp,
    usConvertedToPhp,
    phConvertedToUsd,
    savingsPhp,
    savingsUsd,
    savingsPercentage,
    exchangeRateUsed: usdToPhpRate,
    exchangeRateRecordedAt,
  };
}

/**
 * Evaluates deal quality strictly from recorded historical pricing data.
 * Refuses to invent an arbitrary score when history is insufficient.
 */
export function evaluateDealScore(snapshot: RegionalPriceSnapshot | null): DealEvaluation {
  if (!snapshot || snapshot.currentPrice === null) {
    return {
      classification: 'INSUFFICIENT_DATA',
      label: 'Insufficient History',
      reason: 'No active price record is available to evaluate.',
      dataPointsCount: 0,
      hasSufficientHistory: false,
      region: snapshot?.region ?? null,
      currentPrice: null,
      historicalLowest: null,
      historicalHighest: null,
      percentAboveAllTimeLow: null,
    };
  }

  if (
    snapshot.historyPointCount < MIN_HISTORY_POINTS_FOR_DEAL_SCORE ||
    snapshot.historicalLowest === null ||
    snapshot.historicalHighest === null
  ) {
    return {
      classification: 'INSUFFICIENT_DATA',
      label: 'Limited History',
      reason: `Only ${snapshot.historyPointCount} price record(s) collected so far. At least ${MIN_HISTORY_POINTS_FOR_DEAL_SCORE} historical snapshots are needed for a deal score.`,
      dataPointsCount: snapshot.historyPointCount,
      hasSufficientHistory: false,
      region: snapshot.region,
      currentPrice: snapshot.currentPrice,
      historicalLowest: snapshot.historicalLowest,
      historicalHighest: snapshot.historicalHighest,
      percentAboveAllTimeLow: null,
    };
  }

  const current = snapshot.currentPrice;
  const lowest = snapshot.historicalLowest;
  const highest = snapshot.historicalHighest;
  const original = snapshot.originalPrice ?? highest;

  const percentAboveAllTimeLow =
    lowest > 0 ? Math.round(((current - lowest) / lowest) * 1000) / 10 : 0;

  if (current === 0) {
    return {
      classification: 'EXCELLENT_DEAL',
      label: 'Excellent Deal',
      reason: 'Currently free to download on the eShop.',
      dataPointsCount: snapshot.historyPointCount,
      hasSufficientHistory: true,
      region: snapshot.region,
      currentPrice: current,
      historicalLowest: lowest,
      historicalHighest: highest,
      percentAboveAllTimeLow: 0,
    };
  }

  const range = Math.max(original - lowest, 0);
  const isDiscounted = snapshot.discountPercentage > 0;

  let classification: DealScoreClassification = 'AVERAGE_DISCOUNT';
  let label = 'Average Discount';
  let reason = '';

  if (!isDiscounted && current >= original) {
    if (lowest < original * 0.9) {
      classification = 'NOT_A_GOOD_DEAL';
      label = 'Not a Good Deal';
      reason: `Currently at full retail price; previously dropped to ${formatCurrency(lowest, snapshot.currency)}.`;
    } else {
      classification = 'AVERAGE_DISCOUNT';
      label = 'Regular Price';
      reason: 'Currently at standard retail price with minimal historical discounting.';
    }
  } else if (current <= lowest * 1.03) {
    classification = 'EXCELLENT_DEAL';
    label = 'Excellent Deal';
    reason:
      current <= lowest
        ? 'Matches or beats the all-time lowest recorded price.'
        : `Within ${percentAboveAllTimeLow}% of the all-time lowest price (${formatCurrency(lowest, snapshot.currency)}).`;
  } else if (range > 0 && (current - lowest) / range <= 0.35) {
    classification = 'GOOD_DEAL';
    label = 'Good Deal';
    reason: `Strong discount (${snapshot.discountPercentage}% off) close to the historical low of ${formatCurrency(lowest, snapshot.currency)}.`;
  } else if (isDiscounted) {
    classification = 'AVERAGE_DISCOUNT';
    label = 'Average Discount';
    reason: `Discounted ${snapshot.discountPercentage}%, though previously available for ${formatCurrency(lowest, snapshot.currency)}.`;
  } else {
    classification = 'NOT_A_GOOD_DEAL';
    label = 'Not a Good Deal';
    reason: `Above recent sale levels (all-time low: ${formatCurrency(lowest, snapshot.currency)}).`;
  }

  return {
    classification,
    label,
    reason,
    dataPointsCount: snapshot.historyPointCount,
    hasSufficientHistory: true,
    region: snapshot.region,
    currentPrice: current,
    historicalLowest: lowest,
    historicalHighest: highest,
    percentAboveAllTimeLow,
  };
}
