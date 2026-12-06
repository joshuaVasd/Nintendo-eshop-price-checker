import { Router, type RequestHandler } from 'express';
import type { PrismaClient } from '@prisma/client';
import { requireAdmin } from '../middleware/security.js';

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

      res.json({ recentJobs, providers });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
