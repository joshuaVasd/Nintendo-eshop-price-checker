import { Queue } from 'bullmq';
import { z } from 'zod';
import { createRedisConnection, isRedisConfigured } from '../config/redis.js';

export const QUEUE_NAMES = {
  PRICE_SYNC: 'price-sync',
  NOTIFICATION_DISPATCH: 'notification-dispatch',
} as const;

// SECURITY: Strict Zod schemas for every job payload.
// Zero user PII (emails, tokens, passwords) is ever stored in BullMQ job payloads.
export const priceSyncJobPayloadSchema = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('price-refresh'),
      regions: z.array(z.enum(['US', 'PH'])).min(1).max(2).default(['US', 'PH']),
    })
    .strict(),
  z
    .object({
      kind: z.literal('catalog-sync'),
      regions: z.array(z.enum(['US', 'PH'])).min(1).max(2).default(['US', 'PH']),
      maxPages: z.number().int().min(1).max(10).default(3),
      onSaleOnly: z.boolean().default(false),
    })
    .strict(),
  z
    .object({
      kind: z.literal('single-game-price-check'),
      gameId: z.string().min(1).max(120).regex(/^[a-zA-Z0-9_-]+$/),
    })
    .strict(),
  z
    .object({
      kind: z.literal('exchange-rate-sync'),
    })
    .strict(),
]);

export type PriceSyncJobPayload = z.infer<typeof priceSyncJobPayloadSchema>;

export const notificationDispatchJobSchema = z
  .object({
    gameId: z.string().min(1).max(120),
    regionalListingId: z.string().min(1).max(120),
    region: z.enum(['US', 'PH']),
    currency: z.enum(['USD', 'PHP']),
    previousPrice: z.number().nullable(),
    newPrice: z.number().min(0),
    originalPrice: z.number().min(0),
    discountPercentage: z.number().int().min(0).max(100),
    isNewDiscount: z.boolean(),
  })
  .strict();

export type NotificationDispatchJobPayload = z.infer<typeof notificationDispatchJobSchema>;

export interface QueueBundle {
  priceSyncQueue: Queue<PriceSyncJobPayload>;
  notificationQueue: Queue<NotificationDispatchJobPayload>;
  close: () => Promise<void>;
}

let singletonBundle: QueueBundle | null = null;

export function getQueues(): QueueBundle | null {
  if (!isRedisConfigured()) return null;
  if (singletonBundle) return singletonBundle;

  const connection = createRedisConnection('queue');

  const defaultJobOptions = {
    attempts: 3,
    backoff: {
      type: 'exponential' as const,
      delay: 5_000,
    },
    removeOnComplete: { count: 200 },
    removeOnFail: { count: 100 },
  };

  const priceSyncQueue = new Queue<PriceSyncJobPayload>(QUEUE_NAMES.PRICE_SYNC, {
    connection,
    defaultJobOptions,
  });

  const notificationQueue = new Queue<NotificationDispatchJobPayload>(
    QUEUE_NAMES.NOTIFICATION_DISPATCH,
    {
      connection,
      defaultJobOptions,
    },
  );

  singletonBundle = {
    priceSyncQueue,
    notificationQueue,
    async close() {
      await Promise.all([priceSyncQueue.close(), notificationQueue.close()]);
      await connection.quit();
      singletonBundle = null;
    },
  };

  return singletonBundle;
}
