import type { PrismaClient } from '@prisma/client';
import type {
  AvailabilityStatus,
  CurrencyCode,
  ExchangeRateInfo,
  GameFilterParams,
  GamePriceHistoryResponse,
  GameSummary,
  HistoryRange,
  PaginatedResponse,
  RegionCode,
  RegionalPriceSnapshot,
} from '@ns-price/shared';
import { compareRegionalPrices, evaluateDealScore } from '@ns-price/shared';

function toNumberOrNull(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

const DEFAULT_FALLBACK_USD_PHP = 58.5;

export class GameService {
  constructor(private readonly db: PrismaClient) {}

  async getLatestExchangeRate(): Promise<ExchangeRateInfo> {
    const latest = await this.db.exchangeRate.findFirst({
      where: { baseCurrency: 'USD', targetCurrency: 'PHP' },
      orderBy: { recordedAt: 'desc' },
      select: {
        baseCurrency: true,
        targetCurrency: true,
        exchangeRate: true,
        provider: true,
        recordedAt: true,
      },
    });

    if (!latest) {
      return {
        baseCurrency: 'USD',
        targetCurrency: 'PHP',
        rate: DEFAULT_FALLBACK_USD_PHP,
        provider: 'Fallback (sync pending)',
        recordedAt: new Date().toISOString(),
      };
    }

    return {
      baseCurrency: 'USD',
      targetCurrency: 'PHP',
      rate: Number(latest.exchangeRate),
      provider: latest.provider,
      recordedAt: latest.recordedAt.toISOString(),
    };
  }

  private async hydrateGameSummaries(
    gameRows: Array<{
      id: string;
      slug: string;
      title: string;
      description: string;
      coverImage: string;
      publisher: string;
      developer: string | null;
      genres: string[];
      platform: string;
      releaseDate: Date | null;
      popularityScore: number;
      updatedAt: Date;
      regionalListings: Array<{
        id: string;
        region: string;
        regionalGameId: string;
        storeUrl: string | null;
        availabilityStatus: string;
        currentPrice: {
          originalPrice: unknown;
          currentPrice: unknown;
          currency: string;
          discountPercentage: number;
          saleStart: Date | null;
          saleEnd: Date | null;
          lastCheckedAt: Date;
        } | null;
      }>;
    }>,
    fx: ExchangeRateInfo,
  ): Promise<GameSummary[]> {
    const listingIds = gameRows.flatMap((g) => g.regionalListings.map((l) => l.id));

    const historyAggs =
      listingIds.length > 0
        ? await this.db.priceHistory.groupBy({
            by: ['regionalListingId'],
            where: { regionalListingId: { in: listingIds } },
            _min: { price: true },
            _max: { price: true },
            _count: { _all: true },
          })
        : [];

    const aggByListing = new Map(
      historyAggs.map((a) => [
        a.regionalListingId,
        {
          min: toNumberOrNull(a._min.price),
          max: toNumberOrNull(a._max.price),
          count: a._count._all,
        },
      ]),
    );

    return gameRows.map((g) => {
      const buildSnap = (region: RegionCode): RegionalPriceSnapshot | null => {
        const listing = g.regionalListings.find((l) => l.region === region);
        if (!listing) return null;
        const p = listing.currentPrice;
        const agg = aggByListing.get(listing.id);
        const currentVal = toNumberOrNull(p?.currentPrice);
        const originalVal = toNumberOrNull(p?.originalPrice);
        const histLow = agg?.min ?? currentVal;
        const histHigh = agg?.max ?? originalVal;
        const count = agg?.count ?? 0;

        return {
          listingId: listing.id,
          region,
          regionalGameId: listing.regionalGameId,
          storeUrl: listing.storeUrl,
          availabilityStatus: listing.availabilityStatus as AvailabilityStatus,
          currency: (p?.currency as CurrencyCode) ?? (region === 'US' ? 'USD' : 'PHP'),
          originalPrice: originalVal,
          currentPrice: currentVal,
          discountPercentage: p?.discountPercentage ?? 0,
          saleStart: p?.saleStart?.toISOString() ?? null,
          saleEnd: p?.saleEnd?.toISOString() ?? null,
          lastCheckedAt: p?.lastCheckedAt.toISOString() ?? g.updatedAt.toISOString(),
          historicalLowest: histLow,
          historicalHighest: histHigh,
          historyPointCount: count,
          isAtAllTimeLow:
            currentVal !== null && histLow !== null && count >= 3 && currentVal <= histLow,
          isNearAllTimeLow:
            currentVal !== null &&
            histLow !== null &&
            histLow > 0 &&
            count >= 3 &&
            currentVal <= histLow * 1.08,
        };
      };

      const us = buildSnap('US');
      const ph = buildSnap('PH');
      const comparison = compareRegionalPrices(us, ph, fx.rate, fx.recordedAt);
      const primarySnap =
        comparison.cheapestRegion === 'PH'
          ? ph
          : comparison.cheapestRegion === 'US'
            ? us
            : us ?? ph;
      const dealEvaluation = evaluateDealScore(primarySnap);

      const lastUpdatedAt =
        us && ph
          ? new Date(us.lastCheckedAt) > new Date(ph.lastCheckedAt)
            ? us.lastCheckedAt
            : ph.lastCheckedAt
          : us?.lastCheckedAt ?? ph?.lastCheckedAt ?? g.updatedAt.toISOString();

      // SECURITY: Explicit public projection — zero user/private fields can ever enter GameSummary.
      return {
        id: g.id,
        slug: g.slug,
        title: g.title,
        description: g.description,
        coverImage: g.coverImage,
        publisher: g.publisher,
        developer: g.developer,
        genres: g.genres,
        platform: g.platform,
        releaseDate: g.releaseDate?.toISOString() ?? null,
        popularityScore: g.popularityScore,
        us,
        ph,
        comparison,
        dealEvaluation,
        lastUpdatedAt,
      };
    });
  }

  async listGames(params: GameFilterParams): Promise<PaginatedResponse<GameSummary>> {
    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 12));
    const q = params.q?.trim();

    const rows = await this.db.game.findMany({
      where: {
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: 'insensitive' } },
                { publisher: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
        ...(params.genre && params.genre !== 'ALL' ? { genres: { has: params.genre } } : {}),
      },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        coverImage: true,
        publisher: true,
        developer: true,
        genres: true,
        platform: true,
        releaseDate: true,
        popularityScore: true,
        updatedAt: true,
        regionalListings: {
          select: {
            id: true,
            region: true,
            regionalGameId: true,
            storeUrl: true,
            availabilityStatus: true,
            currentPrice: {
              select: {
                originalPrice: true,
                currentPrice: true,
                currency: true,
                discountPercentage: true,
                saleStart: true,
                saleEnd: true,
                lastCheckedAt: true,
              },
            },
          },
        },
      },
      take: 500,
    });

    const fx = await this.getLatestExchangeRate();
    let summaries = await this.hydrateGameSummaries(rows, fx);

    const bestDiscount = (g: GameSummary) =>
      Math.max(g.us?.discountPercentage ?? 0, g.ph?.discountPercentage ?? 0);
    const effectivePhp = (g: GameSummary) => {
      const vals = [g.ph?.currentPrice, g.comparison.usConvertedToPhp].filter(
        (v): v is number => v !== null && v !== undefined,
      );
      return vals.length > 0 ? Math.min(...vals) : Number.POSITIVE_INFINITY;
    };

    if (params.region === 'US') {
      summaries = summaries.filter((g) => g.comparison.usAvailable);
    } else if (params.region === 'PH') {
      summaries = summaries.filter((g) => g.comparison.phAvailable);
    }

    if (params.discountedOnly) {
      summaries = summaries.filter((g) => bestDiscount(g) > 0);
    }

    if (params.freeOnly) {
      summaries = summaries.filter(
        (g) => g.us?.currentPrice === 0 || g.ph?.currentPrice === 0,
      );
    }

    if (typeof params.maxPrice === 'number' && params.maxPrice >= 0) {
      const currency = params.maxPriceCurrency ?? 'PHP';
      summaries = summaries.filter((g) => {
        if (currency === 'USD') {
          const usP = g.us?.currentPrice ?? Number.POSITIVE_INFINITY;
          const phUsd = g.comparison.phConvertedToUsd ?? Number.POSITIVE_INFINITY;
          return Math.min(usP, phUsd) <= params.maxPrice!;
        }
        return effectivePhp(g) <= params.maxPrice!;
      });
    }

    if (typeof params.minDiscount === 'number' && params.minDiscount > 0) {
      summaries = summaries.filter((g) => bestDiscount(g) >= params.minDiscount!);
    }

    if (params.cheapestRegion && params.cheapestRegion !== 'ALL') {
      summaries = summaries.filter(
        (g) => g.comparison.cheapestRegion === params.cheapestRegion,
      );
    }

    if (params.availableInBoth) {
      summaries = summaries.filter((g) => g.comparison.availableInBoth);
    }

    if (params.atHistoricalLow) {
      summaries = summaries.filter((g) =>
        Boolean(g.us?.isAtAllTimeLow || g.ph?.isAtAllTimeLow),
      );
    }

    summaries.sort((a, b) => {
      switch (params.sort ?? 'discount_desc') {
        case 'price_asc':
          return effectivePhp(a) - effectivePhp(b);
        case 'price_desc':
          return effectivePhp(b) - effectivePhp(a);
        case 'discount_desc':
          return bestDiscount(b) - bestDiscount(a);
        case 'recently_updated':
          return new Date(b.lastUpdatedAt).getTime() - new Date(a.lastUpdatedAt).getTime();
        case 'title_asc':
          return a.title.localeCompare(b.title);
        case 'price_diff_desc':
          return (b.comparison.savingsPhp ?? -1) - (a.comparison.savingsPhp ?? -1);
        case 'cheapest_region': {
          const rank = (r: string | null) => (r === 'PH' ? 0 : r === 'US' ? 1 : 2);
          return rank(a.comparison.cheapestRegion) - rank(b.comparison.cheapestRegion);
        }
        default:
          return 0;
      }
    });

    const total = summaries.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * pageSize;

    return {
      items: summaries.slice(offset, offset + pageSize),
      total,
      page: safePage,
      pageSize,
      totalPages,
    };
  }

  async getGameById(idOrSlug: string): Promise<GameSummary | null> {
    const row = await this.db.game.findFirst({
      where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        coverImage: true,
        publisher: true,
        developer: true,
        genres: true,
        platform: true,
        releaseDate: true,
        popularityScore: true,
        updatedAt: true,
        regionalListings: {
          select: {
            id: true,
            region: true,
            regionalGameId: true,
            storeUrl: true,
            availabilityStatus: true,
            currentPrice: {
              select: {
                originalPrice: true,
                currentPrice: true,
                currency: true,
                discountPercentage: true,
                saleStart: true,
                saleEnd: true,
                lastCheckedAt: true,
              },
            },
          },
        },
      },
    });

    if (!row) return null;
    const fx = await this.getLatestExchangeRate();
    const [summary] = await this.hydrateGameSummaries([row], fx);
    return summary ?? null;
  }

  async getPriceHistory(
    gameIdOrSlug: string,
    region: RegionCode,
    range: HistoryRange,
  ): Promise<GamePriceHistoryResponse | null> {
    const game = await this.db.game.findFirst({
      where: { OR: [{ id: gameIdOrSlug }, { slug: gameIdOrSlug }] },
      select: { id: true },
    });
    if (!game) return null;

    const listing = await this.db.regionalListing.findUnique({
      where: { gameId_region: { gameId: game.id, region } },
      select: {
        id: true,
        currentPrice: { select: { currentPrice: true, currency: true } },
      },
    });

    const currency: CurrencyCode = region === 'US' ? 'USD' : 'PHP';
    if (!listing) {
      return {
        gameId: game.id,
        region,
        currency,
        range,
        points: [],
        historicalLowest: null,
        historicalHighest: null,
        currentPrice: null,
        hasLimitedHistory: true,
        trackingStartedAt: null,
      };
    }

    const rangeDays: Record<HistoryRange, number | null> = {
      '7d': 7,
      '30d': 30,
      '3m': 90,
      '6m': 180,
      '1y': 365,
      all: null,
    };

    const days = rangeDays[range];
    const cutoff = days ? new Date(Date.now() - days * 86400 * 1000) : undefined;

    const [allAgg, points] = await Promise.all([
      this.db.priceHistory.aggregate({
        where: { regionalListingId: listing.id },
        _min: { price: true, recordedAt: true },
        _max: { price: true },
        _count: { _all: true },
      }),
      this.db.priceHistory.findMany({
        where: {
          regionalListingId: listing.id,
          ...(cutoff ? { recordedAt: { gte: cutoff } } : {}),
        },
        orderBy: { recordedAt: 'asc' },
        select: {
          id: true,
          price: true,
          originalPrice: true,
          discountPercentage: true,
          recordedAt: true,
        },
        take: 500,
      }),
    ]);

    return {
      gameId: game.id,
      region,
      currency,
      range,
      points: points.map((p) => ({
        id: p.id,
        region,
        price: Number(p.price),
        originalPrice: Number(p.originalPrice),
        discountPercentage: p.discountPercentage,
        currency,
        recordedAt: p.recordedAt.toISOString(),
      })),
      historicalLowest: toNumberOrNull(allAgg._min.price),
      historicalHighest: toNumberOrNull(allAgg._max.price),
      currentPrice: toNumberOrNull(listing.currentPrice?.currentPrice),
      hasLimitedHistory: allAgg._count._all < 3,
      trackingStartedAt: allAgg._min.recordedAt?.toISOString() ?? null,
    };
  }
}
