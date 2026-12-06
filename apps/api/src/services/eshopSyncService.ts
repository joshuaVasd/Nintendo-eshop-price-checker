import type { PrismaClient } from '@prisma/client';
import type { RegionCode } from '@ns-price/shared';
import { logger } from '../config/logger.js';
import type {
  IExchangeRateProvider,
  IPriceProvider,
  IRegionCatalogProvider,
  LivePriceRecord,
  RegionCatalogItem,
} from '../providers/types.js';
import { UsEshopProvider } from '../providers/usEshopProvider.js';
import { PhEshopProvider } from '../providers/phEshopProvider.js';
import { NintendoPriceApiProvider } from '../providers/nintendoPriceProvider.js';
import { ExchangeRateProvider } from '../providers/exchangeRateProvider.js';

/**
 * Normalizes a game title + platform into a deterministic canonical key so
 * US and Philippine listings for the same title link to one `Game` row while
 * keeping Switch vs Switch 2 editions distinct.
 */
export function canonicalizeGameKey(
  title: string,
  platform: 'Nintendo Switch' | 'Nintendo Switch 2',
): string {
  const normalizedTitle = title
    .replace(/[™®©]/g, '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'`]/g, '')
    .replace(/\s*[-–—:]\s*nintendo switch 2 edition/gi, '')
    .replace(/\s*[-–—:]\s*nintendo switch edition/gi, '')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .toLowerCase();

  const platformSuffix = platform === 'Nintendo Switch 2' ? 'switch2' : 'switch';
  return `${normalizedTitle}::${platformSuffix}`;
}

export function slugifyGameTitle(
  title: string,
  platform: 'Nintendo Switch' | 'Nintendo Switch 2',
): string {
  const base = title
    .replace(/[™®©’'`]/g, '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

  return platform === 'Nintendo Switch 2' ? `${base}-switch-2` : base;
}

export interface PriceChangeEvent {
  gameId: string;
  gameTitle: string;
  regionalListingId: string;
  region: RegionCode;
  currency: 'USD' | 'PHP';
  previousPrice: number | null;
  newPrice: number;
  originalPrice: number;
  discountPercentage: number;
  isNewDiscount: boolean;
}

export interface SyncResultSummary {
  providerName: string;
  region?: RegionCode;
  fetched: number;
  saved: number;
  priceChanges: PriceChangeEvent[];
  durationMs: number;
}

export class EshopSyncService {
  private readonly usProvider: IRegionCatalogProvider;
  private readonly phProvider: IRegionCatalogProvider;
  private readonly priceProvider: IPriceProvider;
  private readonly fxProvider: IExchangeRateProvider;

  constructor(
    private readonly db: PrismaClient,
    providers?: {
      usProvider?: IRegionCatalogProvider;
      phProvider?: IRegionCatalogProvider;
      priceProvider?: IPriceProvider;
      fxProvider?: IExchangeRateProvider;
    },
  ) {
    this.usProvider = providers?.usProvider ?? new UsEshopProvider();
    this.phProvider = providers?.phProvider ?? new PhEshopProvider();
    this.priceProvider = providers?.priceProvider ?? new NintendoPriceApiProvider();
    this.fxProvider = providers?.fxProvider ?? new ExchangeRateProvider();
  }

  private async recordProviderHealth(
    providerName: string,
    region: RegionCode | null,
    success: boolean,
    stats: { fetched: number; saved: number; durationMs: number; errorMessage?: string },
  ) {
    await this.db.dataCollectionLog.create({
      data: {
        providerName,
        region,
        success,
        recordsFetched: stats.fetched,
        recordsSaved: stats.saved,
        durationMs: stats.durationMs,
        errorMessage: stats.errorMessage ?? null,
      },
    });

    const existing = await this.db.providerStatus.findUnique({
      where: { providerName },
      select: { consecutiveFails: true },
    });

    const fails = success ? 0 : (existing?.consecutiveFails ?? 0) + 1;
    await this.db.providerStatus.upsert({
      where: { providerName },
      create: {
        providerName,
        region,
        status: success ? 'HEALTHY' : fails >= 3 ? 'DOWN' : 'DEGRADED',
        lastSuccessAt: success ? new Date() : null,
        lastFailureAt: success ? null : new Date(),
        consecutiveFails: fails,
        lastErrorSummary: success ? null : (stats.errorMessage ?? 'Unknown failure'),
      },
      update: {
        status: success ? 'HEALTHY' : fails >= 3 ? 'DOWN' : 'DEGRADED',
        ...(success ? { lastSuccessAt: new Date(), lastErrorSummary: null } : {}),
        ...(!success
          ? { lastFailureAt: new Date(), lastErrorSummary: stats.errorMessage ?? 'Unknown failure' }
          : {}),
        consecutiveFails: fails,
      },
    });
  }

  async syncExchangeRate(): Promise<{ rate: number; provider: string }> {
    const start = Date.now();
    try {
      const quote = await this.fxProvider.fetchUsdToPhp();
      await this.db.exchangeRate.create({
        data: {
          baseCurrency: quote.baseCurrency,
          targetCurrency: quote.targetCurrency,
          exchangeRate: quote.rate,
          provider: quote.provider,
          recordedAt: quote.recordedAt,
        },
      });

      await this.recordProviderHealth(this.fxProvider.providerName, null, true, {
        fetched: 1,
        saved: 1,
        durationMs: Date.now() - start,
      });

      logger.info('Synced live USD->PHP exchange rate', {
        provider: quote.provider,
        rate: quote.rate,
      });

      return { rate: quote.rate, provider: quote.provider };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Exchange rate sync failed';
      await this.recordProviderHealth(this.fxProvider.providerName, null, false, {
        fetched: 0,
        saved: 0,
        durationMs: Date.now() - start,
        errorMessage: msg,
      });
      throw err;
    }
  }

  async syncRegionCatalog(
    region: RegionCode,
    options?: { maxPages?: number; pageSize?: number; onSaleOnly?: boolean; verifyLivePrices?: boolean },
  ): Promise<SyncResultSummary> {
    const provider = region === 'US' ? this.usProvider : this.phProvider;
    const start = Date.now();
    const eventKey = `${region}-${new Date().toISOString().slice(0, 13)}`; // Hourly dedup window
    const priceChanges: PriceChangeEvent[] = [];

    try {
      const catalogItems = await provider.fetchCatalog(options);
      let livePriceMap = new Map<string, LivePriceRecord>();

      if (options?.verifyLivePrices !== false && catalogItems.length > 0) {
        try {
          const livePrices = await this.priceProvider.fetchPrices(
            region,
            catalogItems.map((i) => i.regionalGameId),
          );
          livePriceMap = new Map(livePrices.map((p) => [p.regionalGameId, p]));
        } catch (priceErr) {
          logger.warn('Real-time Nintendo Price API batch failed; using catalog prices', {
            region,
            reason: priceErr instanceof Error ? priceErr.message : 'unknown',
          });
        }
      }

      let saved = 0;
      for (const item of catalogItems) {
        const verified = livePriceMap.get(item.regionalGameId);
        const merged: RegionCatalogItem = verified
          ? {
              ...item,
              availabilityStatus: verified.availabilityStatus,
              originalPrice: verified.originalPrice ?? item.originalPrice,
              currentPrice: verified.currentPrice ?? item.currentPrice,
              discountPercentage: verified.discountPercentage,
              saleStart: verified.saleStart ?? item.saleStart,
              saleEnd: verified.saleEnd ?? item.saleEnd,
            }
          : item;

        const change = await this.upsertCatalogItem(merged, eventKey);
        if (change) priceChanges.push(change);
        saved++;
      }

      const durationMs = Date.now() - start;
      await this.recordProviderHealth(provider.providerName, region, true, {
        fetched: catalogItems.length,
        saved,
        durationMs,
      });

      return {
        providerName: provider.providerName,
        region,
        fetched: catalogItems.length,
        saved,
        priceChanges,
        durationMs,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Catalog sync failed';
      await this.recordProviderHealth(provider.providerName, region, false, {
        fetched: 0,
        saved: 0,
        durationMs: Date.now() - start,
        errorMessage: msg,
      });
      throw err;
    }
  }

  private async upsertCatalogItem(
    item: RegionCatalogItem,
    eventKey: string,
  ): Promise<PriceChangeEvent | null> {
    const canonicalKey = canonicalizeGameKey(item.title, item.platform);
    const slug = slugifyGameTitle(item.title, item.platform);

    const game = await this.db.game.upsert({
      where: { canonicalKey },
      create: {
        canonicalKey,
        slug: `${slug}-${item.regionalGameId.slice(-5)}`,
        title: item.title,
        description: item.description,
        coverImage: item.coverImage,
        publisher: item.publisher,
        developer: item.developer,
        genres: item.genres,
        platform: item.platform,
        releaseDate: item.releaseDate,
        popularityScore: item.popularityScore,
      },
      update: {
        ...(item.description ? { description: item.description } : {}),
        ...(item.coverImage ? { coverImage: item.coverImage } : {}),
        ...(item.developer ? { developer: item.developer } : {}),
        ...(item.genres.length > 0 ? { genres: item.genres } : {}),
        ...(item.releaseDate ? { releaseDate: item.releaseDate } : {}),
        popularityScore: { set: item.popularityScore },
      },
      select: { id: true, title: true },
    });

    const listing = await this.db.regionalListing.upsert({
      where: {
        gameId_region: {
          gameId: game.id,
          region: item.region,
        },
      },
      create: {
        gameId: game.id,
        region: item.region,
        regionalGameId: item.regionalGameId,
        storeUrl: item.storeUrl,
        availabilityStatus: item.availabilityStatus,
      },
      update: {
        regionalGameId: item.regionalGameId,
        storeUrl: item.storeUrl,
        availabilityStatus: item.availabilityStatus,
      },
      select: {
        id: true,
        currentPrice: {
          select: {
            currentPrice: true,
            discountPercentage: true,
          },
        },
      },
    });

    const prevPrice =
      listing.currentPrice?.currentPrice !== null &&
      listing.currentPrice?.currentPrice !== undefined
        ? Number(listing.currentPrice.currentPrice)
        : null;
    const prevDiscount = listing.currentPrice?.discountPercentage ?? 0;

    await this.db.price.upsert({
      where: { regionalListingId: listing.id },
      create: {
        regionalListingId: listing.id,
        originalPrice: item.originalPrice,
        currentPrice: item.currentPrice,
        currency: item.currency,
        discountPercentage: item.discountPercentage,
        saleStart: item.saleStart,
        saleEnd: item.saleEnd,
        lastCheckedAt: new Date(),
      },
      update: {
        originalPrice: item.originalPrice,
        currentPrice: item.currentPrice,
        currency: item.currency,
        discountPercentage: item.discountPercentage,
        saleStart: item.saleStart,
        saleEnd: item.saleEnd,
        lastCheckedAt: new Date(),
      },
    });

    // Record deduplicated historical snapshot only when an actual price is present
    // and either this is the first snapshot or the price changed.
    const priceChanged =
      item.currentPrice !== null &&
      (prevPrice === null || Math.abs(prevPrice - item.currentPrice) > 0.001);

    if (item.currentPrice !== null && priceChanged) {
      await this.db.priceHistory.upsert({
        where: {
          regionalListingId_collectionEventKey: {
            regionalListingId: listing.id,
            collectionEventKey: eventKey,
          },
        },
        create: {
          regionalListingId: listing.id,
          price: item.currentPrice,
          originalPrice: item.originalPrice ?? item.currentPrice,
          discountPercentage: item.discountPercentage,
          collectionEventKey: eventKey,
          recordedAt: new Date(),
        },
        update: {},
      });

      if (prevPrice !== null && item.currentPrice < prevPrice) {
        return {
          gameId: game.id,
          gameTitle: game.title,
          regionalListingId: listing.id,
          region: item.region,
          currency: item.currency,
          previousPrice: prevPrice,
          newPrice: item.currentPrice,
          originalPrice: item.originalPrice ?? item.currentPrice,
          discountPercentage: item.discountPercentage,
          isNewDiscount: prevDiscount === 0 && item.discountPercentage > 0,
        };
      }
    }

    return null;
  }

  async refreshTrackedPricesForRegion(region: RegionCode): Promise<SyncResultSummary> {
    const start = Date.now();
    const listings = await this.db.regionalListing.findMany({
      where: { region },
      select: {
        id: true,
        regionalGameId: true,
        game: { select: { id: true, title: true } },
        currentPrice: { select: { currentPrice: true, discountPercentage: true } },
      },
    });

    if (listings.length === 0) {
      return {
        providerName: this.priceProvider.providerName,
        region,
        fetched: 0,
        saved: 0,
        priceChanges: [],
        durationMs: Date.now() - start,
      };
    }

    const eventKey = `${region}-check-${new Date().toISOString().slice(0, 13)}`;
    const priceChanges: PriceChangeEvent[] = [];

    try {
      const liveRecords = await this.priceProvider.fetchPrices(
        region,
        listings.map((l) => l.regionalGameId),
      );
      const byId = new Map(liveRecords.map((r) => [r.regionalGameId, r]));

      let saved = 0;
      for (const listing of listings) {
        const live = byId.get(listing.regionalGameId);
        if (!live) continue;

        const prevPrice =
          listing.currentPrice?.currentPrice !== null &&
          listing.currentPrice?.currentPrice !== undefined
            ? Number(listing.currentPrice.currentPrice)
            : null;
        const prevDiscount = listing.currentPrice?.discountPercentage ?? 0;

        await this.db.regionalListing.update({
          where: { id: listing.id },
          data: { availabilityStatus: live.availabilityStatus },
        });

        await this.db.price.upsert({
          where: { regionalListingId: listing.id },
          create: {
            regionalListingId: listing.id,
            originalPrice: live.originalPrice,
            currentPrice: live.currentPrice,
            currency: live.currency,
            discountPercentage: live.discountPercentage,
            saleStart: live.saleStart,
            saleEnd: live.saleEnd,
            lastCheckedAt: new Date(),
          },
          update: {
            originalPrice: live.originalPrice,
            currentPrice: live.currentPrice,
            currency: live.currency,
            discountPercentage: live.discountPercentage,
            saleStart: live.saleStart,
            saleEnd: live.saleEnd,
            lastCheckedAt: new Date(),
          },
        });

        const changed =
          live.currentPrice !== null &&
          (prevPrice === null || Math.abs(prevPrice - live.currentPrice) > 0.001);

        if (live.currentPrice !== null && changed) {
          await this.db.priceHistory.upsert({
            where: {
              regionalListingId_collectionEventKey: {
                regionalListingId: listing.id,
                collectionEventKey: eventKey,
              },
            },
            create: {
              regionalListingId: listing.id,
              price: live.currentPrice,
              originalPrice: live.originalPrice ?? live.currentPrice,
              discountPercentage: live.discountPercentage,
              collectionEventKey: eventKey,
              recordedAt: new Date(),
            },
            update: {},
          });

          if (prevPrice !== null && live.currentPrice < prevPrice) {
            priceChanges.push({
              gameId: listing.game.id,
              gameTitle: listing.game.title,
              regionalListingId: listing.id,
              region,
              currency: live.currency,
              previousPrice: prevPrice,
              newPrice: live.currentPrice,
              originalPrice: live.originalPrice ?? live.currentPrice,
              discountPercentage: live.discountPercentage,
              isNewDiscount: prevDiscount === 0 && live.discountPercentage > 0,
            });
          }
        }
        saved++;
      }

      const durationMs = Date.now() - start;
      await this.recordProviderHealth(this.priceProvider.providerName, region, true, {
        fetched: liveRecords.length,
        saved,
        durationMs,
      });

      return {
        providerName: this.priceProvider.providerName,
        region,
        fetched: liveRecords.length,
        saved,
        priceChanges,
        durationMs,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Price refresh failed';
      await this.recordProviderHealth(this.priceProvider.providerName, region, false, {
        fetched: 0,
        saved: 0,
        durationMs: Date.now() - start,
        errorMessage: msg,
      });
      throw err;
    }
  }
}
