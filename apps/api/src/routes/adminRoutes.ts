import { Router, type RequestHandler } from 'express';
import type { PrismaClient } from '@prisma/client';
import {
  requireAdmin,
  validateBody,
  writeRateLimiter,
} from '../middleware/security.js';
import {
  getQueues,
  priceSyncJobPayloadSchema,
  type PriceSyncJobPayload,
} from '../jobs/queues.js';
import { env } from '../config/env.js';
import { isRedisConfigured } from '../config/redis.js';

export function createAdminRoutes(
  db: PrismaClient,
  requireAuth: RequestHandler,
): Router {
  const router = Router();

  router.use(requireAuth, requireAdmin);
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, private');
    next();
  });

  router.get('/jobs', async (_req, res, next) => {
    try {
      const [recentJobs, providers] = await Promise.all([
        db.backgroundJobLog.findMany({
          orderBy: { startedAt: 'desc' },
          take: 50,
          select: {
            id: true,
            queueName: true,
            jobId: true,
            jobName: true,
            status: true,
            itemsChecked: true,
            itemsUpdated: true,
            errorSummary: true,
            startedAt: true,
            finishedAt: true,
          },
        }),
        db.providerStatus.findMany({
          orderBy: { providerName: 'asc' },
          select: {
            providerName: true,
            region: true,
            status: true,
            lastSuccessAt: true,
            lastFailureAt: true,
            consecutiveFails: true,
            lastErrorSummary: true,
            updatedAt: true,
          },
        }),
      ]);

      let queueMetrics: Record<string, Record<string, number>> | null = null;
      if (isRedisConfigured() && env.NODE_ENV !== 'test') {
        try {
          const queues = getQueues();
          if (queues) {
            const countsPromise = Promise.all([
              queues.priceSyncQueue.getJobCounts(
                'waiting',
                'active',
                'completed',
                'failed',
                'delayed',
              ),
              queues.notificationQueue.getJobCounts(
                'waiting',
                'active',
                'completed',
                'failed',
                'delayed',
              ),
            ]);
            const timeoutPromise = new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('Redis metrics timeout')), 1500),
            );
            const [syncCounts, notifCounts] = await Promise.race([
              countsPromise,
              timeoutPromise,
            ]);
            queueMetrics = {
              priceSync: syncCounts,
              notificationDispatch: notifCounts,
            };
          }
        } catch {
          queueMetrics = null;
        }
      }

      res.json({
        redisConfigured: isRedisConfigured(),
        queueMetrics,
        recentJobs,
        providers,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/jobs/trigger',
    writeRateLimiter,
    validateBody(priceSyncJobPayloadSchema),
    async (req, res, next) => {
      try {
        if (!isRedisConfigured()) {
          res.status(503).json({
            error: 'Redis is not configured; background job queue is unavailable.',
          });
          return;
        }

        const queues = getQueues();
        if (!queues) {
          res.status(503).json({ error: 'Background job queue is unavailable.' });
          return;
        }

        const payload = req.body as PriceSyncJobPayload;
        // Deduplicate manual triggers within the current 5-minute bucket
        const bucket = Math.floor(Date.now() / (5 * 60 * 1000));
        const dedupId =
          payload.kind === 'single-game-price-check'
            ? `manual-${payload.kind}-${payload.gameId}-${bucket}`
            : `manual-${payload.kind}-${bucket}`;

        const job = await queues.priceSyncQueue.add(`manual-${payload.kind}`, payload, {
          jobId: dedupId,
        });

        res.status(202).json({
          queued: true,
          jobId: job.id,
          kind: payload.kind,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
