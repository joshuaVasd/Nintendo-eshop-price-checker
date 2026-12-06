import { describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import {
  notificationDispatchJobSchema,
  priceSyncJobPayloadSchema,
} from '../jobs/queues.js';
import { processPriceSyncJob } from '../jobs/workerProcessor.js';
import type { EshopSyncService } from '../services/eshopSyncService.js';

function createMockJobDb() {
  const logs: Array<Record<string, unknown>> = [];
  const db = {
    backgroundJobLog: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const entry = { id: `job-log-${logs.length + 1}`, ...data };
        logs.push(entry);
        return { id: entry.id };
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Record<string, unknown>;
      }) => {
        const idx = logs.findIndex((l) => l.id === where.id);
        if (idx >= 0) logs[idx] = { ...logs[idx], ...data };
        return logs[idx];
      },
    },
    regionalListing: {
      findMany: async () => [{ region: 'US' }, { region: 'PH' }],
    },
  };
  return { db: db as unknown as PrismaClient, logs };
}

describe('Stage 4 BullMQ Job Validation & Worker Processor', () => {
  it('validates job payloads strictly and rejects unexpected PII or unknown fields', () => {
    expect(() =>
      priceSyncJobPayloadSchema.parse({ kind: 'price-refresh', regions: ['US', 'PH'] }),
    ).not.toThrow();

    expect(() =>
      priceSyncJobPayloadSchema.parse({
        kind: 'price-refresh',
        regions: ['US'],
        userEmail: 'leak@example.com',
      }),
    ).toThrow();

    expect(() =>
      notificationDispatchJobSchema.parse({
        gameId: 'game-1',
        regionalListingId: 'list-1',
        region: 'PH',
        currency: 'PHP',
        previousPrice: 2990,
        newPrice: 2093,
        originalPrice: 2990,
        discountPercentage: 30,
        isNewDiscount: true,
        email: 'never-put-pii-in-queue@example.com',
      }),
    ).toThrow();
  });

  it('logs completed price-refresh runs and enqueues detected price drops without PII', async () => {
    const { db, logs } = createMockJobDb();
    const enqueuePriceChanges = vi.fn(async () => undefined);

    const mockSync = {
      refreshTrackedPricesForRegion: vi.fn(async (region: 'US' | 'PH') => ({
        providerName: 'nintendo_ec_price_api',
        region,
        fetched: 25,
        saved: 25,
        durationMs: 120,
        priceChanges:
          region === 'PH'
            ? [
                {
                  gameId: 'game-zelda',
                  gameTitle: 'Zelda',
                  regionalListingId: 'listing-ph-1',
                  region: 'PH' as const,
                  currency: 'PHP' as const,
                  previousPrice: 3490,
                  newPrice: 2690,
                  originalPrice: 3490,
                  discountPercentage: 23,
                  isNewDiscount: true,
                },
              ]
            : [],
      })),
    } as unknown as EshopSyncService;

    const result = await processPriceSyncJob(
      { kind: 'price-refresh', regions: ['US', 'PH'] },
      { queueName: 'price-sync', jobId: 'job-123', jobName: 'scheduled-price-refresh' },
      { db, syncService: mockSync, enqueuePriceChanges },
    );

    expect(result).toEqual({
      itemsChecked: 50,
      itemsUpdated: 50,
      priceChangesDetected: 1,
    });
    expect(logs).toHaveLength(1);
    expect(logs[0].status).toBe('COMPLETED');
    expect(logs[0].itemsUpdated).toBe(50);
    expect(enqueuePriceChanges).toHaveBeenCalledTimes(1);
    const queued = (enqueuePriceChanges.mock.calls[0] as unknown as [Array<Record<string, unknown>>])[0];
    expect(queued[0].regionalListingId).toBe('listing-ph-1');
    expect(queued[0].newPrice).toBe(2690);
  });

  it('sanitizes credentials from failed job errorSummary before saving to BackgroundJobLog', async () => {
    const { db, logs } = createMockJobDb();
    const failingSync = {
      syncExchangeRate: vi.fn(async () => {
        throw new Error('Connection failed to redis://default:supersecret@redis.internal:6379 token=abc123');
      }),
    } as unknown as EshopSyncService;

    await expect(
      processPriceSyncJob(
        { kind: 'exchange-rate-sync' },
        { queueName: 'price-sync', jobId: 'job-err', jobName: 'scheduled-exchange-rate-sync' },
        { db, syncService: failingSync },
      ),
    ).rejects.toThrow();

    expect(logs).toHaveLength(1);
    expect(logs[0].status).toBe('FAILED');
    expect(String(logs[0].errorSummary)).not.toContain('supersecret');
    expect(String(logs[0].errorSummary)).not.toContain('abc123');
    expect(String(logs[0].errorSummary)).toContain('[REDACTED]');
  });
});
