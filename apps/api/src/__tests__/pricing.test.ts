import { describe, expect, it } from 'vitest';
import {
  compareRegionalPrices,
  computeDiscountPercentage,
  evaluateDealScore,
  type RegionalPriceSnapshot,
} from '@ns-price/shared';

function makeSnap(overrides: Partial<RegionalPriceSnapshot>): RegionalPriceSnapshot {
  return {
    listingId: 'list-1',
    region: 'US',
    regionalGameId: '70010000063714',
    storeUrl: null,
    availabilityStatus: 'AVAILABLE',
    currency: 'USD',
    originalPrice: 69.99,
    currentPrice: 49.99,
    discountPercentage: 29,
    saleStart: null,
    saleEnd: null,
    lastCheckedAt: '2026-12-06T00:00:00Z',
    historicalLowest: 49.99,
    historicalHighest: 69.99,
    historyPointCount: 5,
    isAtAllTimeLow: true,
    isNearAllTimeLow: true,
    ...overrides,
  };
}

describe('Shared Pricing Comparison & Deal Evaluation', () => {
  it('preserves actual regional prices while computing converted savings accurately', () => {
    const us = makeSnap({ region: 'US', currency: 'USD', originalPrice: 69.99, currentPrice: 49.99 });
    const ph = makeSnap({ region: 'PH', currency: 'PHP', originalPrice: 3490, currentPrice: 2690 });

    const cmp = compareRegionalPrices(us, ph, 58.65, '2026-12-06T00:00:00Z');
    expect(cmp.availableInBoth).toBe(true);
    expect(cmp.usPriceUsd).toBe(49.99);
    expect(cmp.phPricePhp).toBe(2690);
    expect(cmp.usConvertedToPhp).toBeCloseTo(2931.91, 1);
    expect(cmp.cheapestRegion).toBe('PH');
    expect(cmp.savingsPhp).toBeGreaterThan(240);
    expect(cmp.savingsPercentage).toBeGreaterThan(8);
  });

  it('handles games unlisted in one region without assuming dual availability', () => {
    const us = makeSnap({ region: 'US', currency: 'USD', currentPrice: 39.99 });
    const phUnlisted = makeSnap({
      region: 'PH',
      currency: 'PHP',
      availabilityStatus: 'UNLISTED',
      originalPrice: null,
      currentPrice: null,
    });

    const cmp = compareRegionalPrices(us, phUnlisted, 58.65, '2026-12-06T00:00:00Z');
    expect(cmp.usAvailable).toBe(true);
    expect(cmp.phAvailable).toBe(false);
    expect(cmp.availableInBoth).toBe(false);
    expect(cmp.cheapestRegion).toBe('US');
    expect(cmp.savingsPhp).toBeNull();
  });

  it('refuses to generate arbitrary deal scores when history has fewer than 3 records', () => {
    const limited = makeSnap({ historyPointCount: 2 });
    const evalRes = evaluateDealScore(limited);
    expect(evalRes.classification).toBe('INSUFFICIENT_DATA');
    expect(evalRes.hasSufficientHistory).toBe(false);
  });

  it('computes discount percentages safely without dividing by zero', () => {
    expect(computeDiscountPercentage(69.99, 49.99)).toBe(29);
    expect(computeDiscountPercentage(0, 0)).toBe(0);
    expect(computeDiscountPercentage(null, 10)).toBe(0);
  });
});
