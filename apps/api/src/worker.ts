import { Worker } from 'bullmq';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { prisma } from './config/prisma.js';
import { createRedisConnection, isRedisConfigured } from './config/redis.js';
import {
  getQueues,
  QUEUE_NAMES,
  type NotificationDispatchJobPayload,
  type PriceSyncJobPayload,
} from './jobs/queues.js';
import { processPriceSyncJob } from './jobs/workerProcessor.js';
import { AlertEvaluationService } from './services/alertEvaluationService.js';

async function registerScheduledJobs() {
  const queues = getQueues();
  if (!queues) return;

  // Deduplicated repeatable schedules via BullMQ Job Schedulers
  await queues.priceSyncQueue.upsertJobScheduler(
    'scheduled-price-refresh',
    { every: env.PRICE_SYNC_INTERVAL_MINUTES * 60 * 1000 },
    {
      name: 'scheduled-price-refresh',
      data: { kind: 'price-refresh', regions: ['US', 'PH'] },
    },
  );

  await queues.priceSyncQueue.upsertJobScheduler(
    'scheduled-exchange-rate-sync',
    { every: env.EXCHANGE_RATE_SYNC_INTERVAL_MINUTES * 60 * 1000 },
    {
      name: 'scheduled-exchange-rate-sync',
      data: { kind: 'exchange-rate-sync' },
    },
  );

  await queues.priceSyncQueue.upsertJobScheduler(
    'scheduled-catalog-sync',
    { every: 24 * 60 * 60 * 1000 },
    {
      name: 'scheduled-catalog-sync',
      data: { kind: 'catalog-sync', regions: ['US', 'PH'], maxPages: 3, onSaleOnly: false },
    },
  );

  logger.info('Registered BullMQ recurring schedules', {
    priceSyncIntervalMinutes: env.PRICE_SYNC_INTERVAL_MINUTES,
    exchangeRateSyncIntervalMinutes: env.EXCHANGE_RATE_SYNC_INTERVAL_MINUTES,
  });
}

async function startWorker() {
  if (!isRedisConfigured()) {
    logger.error('Cannot start BullMQ worker: REDIS_URL is not configured.');
    process.exit(1);
  }

  const queues = getQueues()!;
  const priceWorkerConnection = createRedisConnection('worker');
  const notifWorkerConnection = createRedisConnection('worker');
  const alertEvaluator = new AlertEvaluationService(prisma);

  await registerScheduledJobs();

  const priceSyncWorker = new Worker<PriceSyncJobPayload>(
    QUEUE_NAMES.PRICE_SYNC,
    async (job) => {
      return processPriceSyncJob(
        job.data,
        {
          queueName: QUEUE_NAMES.PRICE_SYNC,
          jobId: job.id,
          jobName: job.name,
        },
        {
          db: prisma,
          async enqueuePriceChanges(changes: NotificationDispatchJobPayload[]) {
            for (const change of changes) {
              // Deterministic jobId per listing+price prevents duplicate alert notifications
              const dedupId = `notify-${change.regionalListingId}-${change.newPrice}`;
              await queues.notificationQueue.add('evaluate-price-change', change, {
                jobId: dedupId,
              });
            }
          },
        },
      );
    },
    {
      connection: priceWorkerConnection,
      concurrency: 1, // Polite sequential execution respecting Nintendo rate limits
    },
  );

  const notificationWorker = new Worker<NotificationDispatchJobPayload>(
    QUEUE_NAMES.NOTIFICATION_DISPATCH,
    async (job) => {
      return alertEvaluator.evaluatePriceChange(job.data);
    },
    {
      connection: notifWorkerConnection,
      concurrency: 2,
    },
  );

  priceSyncWorker.on('failed', (job, err) => {
    logger.error('Price-sync worker job failed', {
      queue: QUEUE_NAMES.PRICE_SYNC,
      jobId: job?.id,
      jobName: job?.name,
      message: err.message,
    });
  });

  notificationWorker.on('failed', (job, err) => {
    logger.error('Notification worker job failed', {
      queue: QUEUE_NAMES.NOTIFICATION_DISPATCH,
      jobId: job?.id,
      jobName: job?.name,
      message: err.message,
    });
  });

  logger.info('Nintendo eShop BullMQ workers started', {
    queues: [QUEUE_NAMES.PRICE_SYNC, QUEUE_NAMES.NOTIFICATION_DISPATCH],
  });

  const shutdown = async (signal: string) => {
    logger.info('Shutting down BullMQ workers', { signal });
    await Promise.all([priceSyncWorker.close(), notificationWorker.close()]);
    await queues.close();
    await Promise.all([priceWorkerConnection.quit(), notifWorkerConnection.quit()]);
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

startWorker().catch(async (err) => {
  logger.error('Worker bootstrap failed', {
    message: err instanceof Error ? err.message : 'unknown',
  });
  await prisma.$disconnect();
  process.exit(1);
});
