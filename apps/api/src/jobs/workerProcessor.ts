import type { PrismaClient } from '@prisma/client';
import { logger } from '../config/logger.js';
import { EshopSyncService, type PriceChangeEvent } from '../services/eshopSyncService.js';
import {
  priceSyncJobPayloadSchema,
  type NotificationDispatchJobPayload,
} from './queues.js';

function sanitizeErrorSummary(err: unknown): string {
  const raw = err instanceof Error ? err.message : 'Unexpected job failure';
  return raw
    .replace(/:\/\/[^:@\s]+:[^@\s]+@/g, '://[REDACTED]@')
    .replace(
      /\b(password|passwd|secret|token|apikey|api_key|authorization)\s*[:=]\s*[^\s,;]+/gi,
      '$1=[REDACTED]',
    )
    .slice(0, 400);
}

export interface JobProcessorDeps {
  db: PrismaClient;
  syncService?: EshopSyncService;
  enqueuePriceChanges?: (changes: NotificationDispatchJobPayload[]) => Promise<void>;
}

export interface ProcessedJobSummary {
  itemsChecked: number;
  itemsUpdated: number;
  priceChangesDetected: number;
}

/**
 * Core BullMQ price-sync job processor.
 * Validates payloads with Zod, runs regional syncs or single-game checks,
 * persists BackgroundJobLog entries, and forwards non-PII price changes.
 */
export async function processPriceSyncJob(
  rawPayload: unknown,
  meta: { queueName: string; jobId?: string; jobName: string },
  deps: JobProcessorDeps,
): Promise<ProcessedJobSummary> {
  const payload = priceSyncJobPayloadSchema.parse(rawPayload);
  const syncService = deps.syncService ?? new EshopSyncService(deps.db);

  const logEntry = await deps.db.backgroundJobLog.create({
    data: {
      queueName: meta.queueName,
      jobId: meta.jobId ?? null,
      jobName: meta.jobName,
      status: 'RUNNING',
      startedAt: new Date(),
    },
    select: { id: true },
  });

  let itemsChecked = 0;
  let itemsUpdated = 0;
  const allPriceChanges: PriceChangeEvent[] = [];

  try {
    switch (payload.kind) {
      case 'exchange-rate-sync': {
        await syncService.syncExchangeRate();
        itemsChecked = 1;
        itemsUpdated = 1;
        break;
      }

      case 'price-refresh': {
        for (const region of payload.regions) {
          const res = await syncService.refreshTrackedPricesForRegion(region);
          itemsChecked += res.fetched;
          itemsUpdated += res.saved;
          allPriceChanges.push(...res.priceChanges);
        }
        break;
      }

      case 'catalog-sync': {
        for (const region of payload.regions) {
          const res = await syncService.syncRegionCatalog(region, {
            maxPages: payload.maxPages,
            onSaleOnly: payload.onSaleOnly,
          });
          itemsChecked += res.fetched;
          itemsUpdated += res.saved;
          allPriceChanges.push(...res.priceChanges);
        }
        break;
      }

      case 'single-game-price-check': {
        const listings = await deps.db.regionalListing.findMany({
          where: { gameId: payload.gameId },
          select: { region: true },
        });
        const regions = Array.from(new Set(listings.map((l) => l.region)));
        for (const region of regions) {
          const res = await syncService.refreshTrackedPricesForRegion(region);
          itemsChecked += res.fetched;
          itemsUpdated += res.saved;
          allPriceChanges.push(
            ...res.priceChanges.filter((c) => c.gameId === payload.gameId),
          );
        }
        break;
      }
    }

    if (allPriceChanges.length > 0 && deps.enqueuePriceChanges) {
      await deps.enqueuePriceChanges(
        allPriceChanges.map((c) => ({
          gameId: c.gameId,
          regionalListingId: c.regionalListingId,
          region: c.region,
          currency: c.currency,
          previousPrice: c.previousPrice,
          newPrice: c.newPrice,
          originalPrice: c.originalPrice,
          discountPercentage: c.discountPercentage,
          isNewDiscount: c.isNewDiscount,
        })),
      );
    }

    await deps.db.backgroundJobLog.update({
      where: { id: logEntry.id },
      data: {
        status: 'COMPLETED',
        itemsChecked,
        itemsUpdated,
        finishedAt: new Date(),
      },
    });

    logger.info('Completed BullMQ price-sync job', {
      jobName: meta.jobName,
      kind: payload.kind,
      itemsChecked,
      itemsUpdated,
      priceChangesDetected: allPriceChanges.length,
    });

    return {
      itemsChecked,
      itemsUpdated,
      priceChangesDetected: allPriceChanges.length,
    };
  } catch (err) {
    const safeSummary = sanitizeErrorSummary(err);
    await deps.db.backgroundJobLog.update({
      where: { id: logEntry.id },
      data: {
        status: 'FAILED',
        itemsChecked,
        itemsUpdated,
        errorSummary: safeSummary,
        finishedAt: new Date(),
      },
    });

    logger.error('BullMQ price-sync job failed', {
      jobName: meta.jobName,
      kind: payload.kind,
      error: safeSummary,
    });
    throw err;
  }
}
