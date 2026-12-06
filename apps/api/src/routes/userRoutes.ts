import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { UserService } from '../services/userService.js';
import { validateBody, validateParams, writeRateLimiter } from '../middleware/security.js';

const safeIdParam = z.object({
  id: z.string().min(1).max(120).regex(/^[a-zA-Z0-9_-]+$/, 'Invalid identifier'),
});

const gameIdParam = z.object({
  gameId: z.string().min(1).max(120).regex(/^[a-zA-Z0-9_-]+$/, 'Invalid game identifier'),
});

// SECURITY: `.strict()` rejects unknown fields (blocks mass assignment like userId, role, isAdmin).
const addWishlistSchema = z
  .object({
    gameId: z.string().min(1).max(120).regex(/^[a-zA-Z0-9_-]+$/),
  })
  .strict();

const createAlertSchema = z
  .object({
    gameId: z.string().min(1).max(120).regex(/^[a-zA-Z0-9_-]+$/),
    region: z.enum(['US', 'PH']),
    targetPrice: z.number().min(0).max(100000),
  })
  .strict();

const updateAlertSchema = z
  .object({
    targetPrice: z.number().min(0).max(100000).optional(),
    enabled: z.boolean().optional(),
  })
  .strict()
  .refine((d) => d.targetPrice !== undefined || d.enabled !== undefined, {
    message: 'At least one field (targetPrice or enabled) must be provided',
  });

const updatePreferencesSchema = z
  .object({
    inAppEnabled: z.boolean().optional(),
    emailEnabled: z.boolean().optional(),
    priceDropAlerts: z.boolean().optional(),
    targetPriceAlerts: z.boolean().optional(),
    newDiscountAlerts: z.boolean().optional(),
    preferredDisplayCurrency: z.enum(['USD', 'PHP']).optional(),
    defaultRegion: z.enum(['US', 'PH']).optional(),
  })
  .strict();

export function createUserRoutes(
  userService: UserService,
  requireAuth: RequestHandler,
): Router {
  const router = Router();

  // Enforce authentication for EVERY route in this router.
  router.use(requireAuth);

  // Prevent browser/proxy caching of private user responses.
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  // --- Current User Profile & Preferences ---
  router.get('/me', async (req, res, next) => {
    try {
      const profile = await userService.getUserProfile(req.authUser!.id);
      if (!profile) {
        res.status(404).json({ error: 'Account not found' });
        return;
      }
      res.json(profile);
    } catch (err) {
      next(err);
    }
  });

  router.put(
    '/settings/preferences',
    writeRateLimiter,
    validateBody(updatePreferencesSchema),
    async (req, res, next) => {
      try {
        const updated = await userService.updatePreferences(req.authUser!.id, req.body);
        if (!updated) {
          res.status(404).json({ error: 'Account not found' });
          return;
        }
        res.json(updated);
      } catch (err) {
        next(err);
      }
    },
  );

  // --- Wishlist ---
  router.get('/wishlist', async (req, res, next) => {
    try {
      const items = await userService.getWishlist(req.authUser!.id);
      res.json(items);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/wishlist',
    writeRateLimiter,
    validateBody(addWishlistSchema),
    async (req, res, next) => {
      try {
        const result = await userService.addToWishlist(req.authUser!.id, req.body.gameId);
        if (result.notFound) {
          res.status(404).json({ error: 'Game not found' });
          return;
        }
        const items = await userService.getWishlist(req.authUser!.id);
        res.status(201).json(items);
      } catch (err) {
        next(err);
      }
    },
  );

  router.delete(
    '/wishlist/:gameId',
    writeRateLimiter,
    validateParams(gameIdParam),
    async (req, res, next) => {
      try {
        const { gameId } = res.locals.validatedParams as z.infer<typeof gameIdParam>;
        const removed = await userService.removeFromWishlist(req.authUser!.id, gameId);
        if (!removed) {
          res.status(404).json({ error: 'Wishlist item not found' });
          return;
        }
        const items = await userService.getWishlist(req.authUser!.id);
        res.json(items);
      } catch (err) {
        next(err);
      }
    },
  );

  // --- Price Alerts ---
  router.get('/alerts', async (req, res, next) => {
    try {
      const alerts = await userService.getPriceAlerts(req.authUser!.id);
      res.json(alerts);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/alerts',
    writeRateLimiter,
    validateBody(createAlertSchema),
    async (req, res, next) => {
      try {
        const result = await userService.createPriceAlert(req.authUser!.id, req.body);
        if ('error' in result) {
          res.status(result.status).json({ error: result.error });
          return;
        }
        const alerts = await userService.getPriceAlerts(req.authUser!.id);
        res.status(201).json(alerts);
      } catch (err) {
        next(err);
      }
    },
  );

  router.put(
    '/alerts/:id',
    writeRateLimiter,
    validateParams(safeIdParam),
    validateBody(updateAlertSchema),
    async (req, res, next) => {
      try {
        const { id } = res.locals.validatedParams as z.infer<typeof safeIdParam>;
        const updated = await userService.updatePriceAlert(req.authUser!.id, id, req.body);
        if (!updated) {
          // Return 404 (not 403) to avoid revealing whether another user's ID exists
          res.status(404).json({ error: 'Price alert not found' });
          return;
        }
        const alerts = await userService.getPriceAlerts(req.authUser!.id);
        res.json(alerts);
      } catch (err) {
        next(err);
      }
    },
  );

  router.delete(
    '/alerts/:id',
    writeRateLimiter,
    validateParams(safeIdParam),
    async (req, res, next) => {
      try {
        const { id } = res.locals.validatedParams as z.infer<typeof safeIdParam>;
        const deleted = await userService.deletePriceAlert(req.authUser!.id, id);
        if (!deleted) {
          res.status(404).json({ error: 'Price alert not found' });
          return;
        }
        const alerts = await userService.getPriceAlerts(req.authUser!.id);
        res.json(alerts);
      } catch (err) {
        next(err);
      }
    },
  );

  // --- Notifications ---
  router.get('/notifications', async (req, res, next) => {
    try {
      const list = await userService.getNotifications(req.authUser!.id);
      res.json(list);
    } catch (err) {
      next(err);
    }
  });

  router.put(
    '/notifications/read-all',
    writeRateLimiter,
    async (req, res, next) => {
      try {
        await userService.markAllNotificationsRead(req.authUser!.id);
        const list = await userService.getNotifications(req.authUser!.id);
        res.json(list);
      } catch (err) {
        next(err);
      }
    },
  );

  router.put(
    '/notifications/:id/read',
    writeRateLimiter,
    validateParams(safeIdParam),
    async (req, res, next) => {
      try {
        const { id } = res.locals.validatedParams as z.infer<typeof safeIdParam>;
        const updated = await userService.markNotificationRead(req.authUser!.id, id);
        if (!updated) {
          res.status(404).json({ error: 'Notification not found' });
          return;
        }
        const list = await userService.getNotifications(req.authUser!.id);
        res.json(list);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
