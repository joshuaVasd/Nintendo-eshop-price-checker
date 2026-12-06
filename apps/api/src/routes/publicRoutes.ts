import { Router } from 'express';
import { z } from 'zod';
import type { GameService } from '../services/gameService.js';
import { publicResponseCache } from '../middleware/cache.js';
import { validateParams, validateQuery } from '../middleware/security.js';

const gamesQuerySchema = z.object({
  q: z.string().max(120).optional(),
  region: z.enum(['ALL', 'US', 'PH']).optional(),
  discountedOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  freeOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  maxPrice: z.coerce.number().min(0).max(100000).optional(),
  maxPriceCurrency: z.enum(['USD', 'PHP']).optional(),
  minDiscount: z.coerce.number().int().min(0).max(100).optional(),
  genre: z.string().max(60).optional(),
  cheapestRegion: z.enum(['ALL', 'US', 'PH']).optional(),
  availableInBoth: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  atHistoricalLow: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  sort: z
    .enum([
      'price_asc',
      'price_desc',
      'discount_desc',
      'recently_updated',
      'title_asc',
      'price_diff_desc',
      'cheapest_region',
    ])
    .optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
  pageSize: z.coerce.number().int().min(1).max(50).optional(),
});

const idParamSchema = z.object({
  id: z.string().min(1).max(120).regex(/^[a-zA-Z0-9_-]+$/, 'Invalid identifier'),
});

const gameIdParamSchema = z.object({
  gameId: z.string().min(1).max(120).regex(/^[a-zA-Z0-9_-]+$/, 'Invalid game identifier'),
});

const historyRegionParamSchema = z.object({
  gameId: z.string().min(1).max(120).regex(/^[a-zA-Z0-9_-]+$/, 'Invalid game identifier'),
  region: z.enum(['US', 'PH', 'us', 'ph']).transform((v) => v.toUpperCase() as 'US' | 'PH'),
});

const historyQuerySchema = z.object({
  range: z.enum(['7d', '30d', '3m', '6m', '1y', 'all']).default('all'),
});

export function createPublicRoutes(gameService: GameService): Router {
  const router = Router();

  // --- Games ---
  router.get(
    '/games',
    publicResponseCache(120),
    validateQuery(gamesQuerySchema),
    async (_req, res, next) => {
    try {
      const data = await gameService.listGames(
        res.locals.validatedQuery as z.infer<typeof gamesQuerySchema>,
      );
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.get('/games/search', validateQuery(gamesQuerySchema), async (_req, res, next) => {
    try {
      const data = await gameService.listGames(
        res.locals.validatedQuery as z.infer<typeof gamesQuerySchema>,
      );
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.get('/games/:id', validateParams(idParamSchema), async (_req, res, next) => {
    try {
      const { id } = res.locals.validatedParams as z.infer<typeof idParamSchema>;
      const game = await gameService.getGameById(id);
      if (!game) {
        res.status(404).json({ error: 'Game not found' });
        return;
      }
      res.json(game);
    } catch (err) {
      next(err);
    }
  });

  // --- Prices ---
  router.get('/prices', validateQuery(gamesQuerySchema), async (_req, res, next) => {
    try {
      const data = await gameService.listGames(
        res.locals.validatedQuery as z.infer<typeof gamesQuerySchema>,
      );
      res.json({
        items: data.items.map((g) => ({
          gameId: g.id,
          title: g.title,
          us: g.us,
          ph: g.ph,
          comparison: g.comparison,
          dealEvaluation: g.dealEvaluation,
          lastUpdatedAt: g.lastUpdatedAt,
        })),
        total: data.total,
        page: data.page,
        pageSize: data.pageSize,
        totalPages: data.totalPages,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get(
    '/prices/compare/:gameId',
    validateParams(gameIdParamSchema),
    async (_req, res, next) => {
      try {
        const { gameId } = res.locals.validatedParams as z.infer<typeof gameIdParamSchema>;
        const game = await gameService.getGameById(gameId);
        if (!game) {
          res.status(404).json({ error: 'Game not found' });
          return;
        }
        res.json({
          gameId: game.id,
          title: game.title,
          us: game.us,
          ph: game.ph,
          comparison: game.comparison,
          dealEvaluation: game.dealEvaluation,
          lastUpdatedAt: game.lastUpdatedAt,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/prices/:gameId', validateParams(gameIdParamSchema), async (_req, res, next) => {
    try {
      const { gameId } = res.locals.validatedParams as z.infer<typeof gameIdParamSchema>;
      const game = await gameService.getGameById(gameId);
      if (!game) {
        res.status(404).json({ error: 'Game not found' });
        return;
      }
      res.json({
        gameId: game.id,
        us: game.us,
        ph: game.ph,
        comparison: game.comparison,
        lastUpdatedAt: game.lastUpdatedAt,
      });
    } catch (err) {
      next(err);
    }
  });

  // --- Price History ---
  router.get(
    '/history/:gameId/:region',
    validateParams(historyRegionParamSchema),
    validateQuery(historyQuerySchema),
    async (_req, res, next) => {
      try {
        const { gameId, region } = res.locals.validatedParams as z.infer<
          typeof historyRegionParamSchema
        >;
        const { range } = res.locals.validatedQuery as z.infer<typeof historyQuerySchema>;
        const history = await gameService.getPriceHistory(gameId, region, range);
        if (!history) {
          res.status(404).json({ error: 'Game not found' });
          return;
        }
        res.json(history);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/history/:gameId',
    validateParams(gameIdParamSchema),
    validateQuery(historyQuerySchema),
    async (_req, res, next) => {
      try {
        const { gameId } = res.locals.validatedParams as z.infer<typeof gameIdParamSchema>;
        const { range } = res.locals.validatedQuery as z.infer<typeof historyQuerySchema>;
        const [us, ph] = await Promise.all([
          gameService.getPriceHistory(gameId, 'US', range),
          gameService.getPriceHistory(gameId, 'PH', range),
        ]);
        if (!us && !ph) {
          res.status(404).json({ error: 'Game not found' });
          return;
        }
        res.json({ gameId, range, us, ph });
      } catch (err) {
        next(err);
      }
    },
  );

  // --- Exchange Rates ---
  router.get('/exchange-rates', publicResponseCache(600), async (_req, res, next) => {
    try {
      const fx = await gameService.getLatestExchangeRate();
      res.json(fx);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
