import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { toNodeHandler } from 'better-auth/node';
import type { PrismaClient } from '@prisma/client';
import { auth } from './auth/betterAuth.js';
import { env } from './config/env.js';
import { prisma as defaultPrisma } from './config/prisma.js';
import {
  apiRateLimiter,
  authRateLimiter,
  createRequireAuth,
  defaultSessionResolver,
  errorHandler,
  type SessionResolver,
} from './middleware/security.js';
import { GameService } from './services/gameService.js';
import { UserService } from './services/userService.js';
import { createPublicRoutes } from './routes/publicRoutes.js';
import { createUserRoutes } from './routes/userRoutes.js';
import { createAdminRoutes } from './routes/adminRoutes.js';

export interface AppDependencies {
  db?: PrismaClient;
  sessionResolver?: SessionResolver;
  gameService?: GameService;
  userService?: UserService;
  mountBetterAuth?: boolean;
}

export function createApp(deps: AppDependencies = {}): Express {
  const db = deps.db ?? defaultPrisma;
  const gameService = deps.gameService ?? new GameService(db);
  const userService = deps.userService ?? new UserService(db);
  const requireAuth = createRequireAuth(deps.sessionResolver ?? defaultSessionResolver);

  const app = express();

  // Trust 1 proxy hop (Railway / Vercel edge proxy) so req.ip and Secure cookies work accurately
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Strict HTTP Security Headers
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'none'"],
        },
      },
      frameguard: { action: 'deny' },
      referrerPolicy: { policy: 'no-referrer' },
      hsts:
        env.NODE_ENV === 'production'
          ? { maxAge: 31536000, includeSubDomains: true, preload: true }
          : false,
      noSniff: true,
    }),
  );

  // Strict origin allowlist — never allow wildcard `*` with credentials: true
  const allowedOrigins = new Set([env.CORS_ORIGIN]);
  app.use(
    cors({
      origin(origin, callback) {
        // Allow server-to-server / non-browser requests with no Origin header
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.has(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );

  // Healthcheck (unauthenticated, exposes zero sensitive config or secrets)
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'ns-price-tracker-api', timestamp: new Date().toISOString() });
  });

  // Better Auth handler MUST mount BEFORE express.json() so it can parse raw streams cleanly
  if (deps.mountBetterAuth !== false) {
    app.all('/api/auth/*', authRateLimiter, toNodeHandler(auth));
  }

  // Tight JSON body size limit to defend against payload DoS
  app.use(express.json({ limit: '64kb' }));
  app.use('/api', apiRateLimiter);

  // Public catalog, pricing, history, and FX routes
  app.use('/api', createPublicRoutes(gameService));

  // Protected user routes (strictly owner-scoped)
  app.use('/api', createUserRoutes(userService, requireAuth));

  // Protected admin routes (strictly role-checked)
  app.use('/api/admin', createAdminRoutes(db, requireAuth));

  // 404 fallback
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
  });

  // Sanitized centralized error handler
  app.use(errorHandler);

  return app;
}
