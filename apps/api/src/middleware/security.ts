import type { NextFunction, Request, RequestHandler, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { fromNodeHeaders } from 'better-auth/node';
import { ZodError, type ZodTypeAny } from 'zod';
import { auth } from '../auth/betterAuth.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  username: string;
  role: 'USER' | 'ADMIN';
}

export type SessionResolver = (req: Request) => Promise<AuthenticatedUser | null>;

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
    }
  }
}

export const defaultSessionResolver: SessionResolver = async (req) => {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });
  if (!session?.user?.id) {
    return null;
  }
  const userRecord = session.user as {
    id: string;
    email: string;
    name?: string | null;
    username?: string | null;
    role?: string | null;
  };
  return {
    id: userRecord.id,
    email: userRecord.email,
    username: userRecord.username || userRecord.name || 'player',
    role: userRecord.role === 'ADMIN' ? 'ADMIN' : 'USER',
  };
};

export function createRequireAuth(resolver: SessionResolver = defaultSessionResolver): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await resolver(req);
      if (!user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }
      req.authUser = user;
      next();
    } catch (err) {
      logger.warn('Session resolution failed', {
        path: req.path,
        reason: err instanceof Error ? err.message : 'unknown',
      });
      res.status(401).json({ error: 'Invalid or expired session' });
    }
  };
}

export const requireAdmin: RequestHandler = (req, res, next) => {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  if (req.authUser.role !== 'ADMIN') {
    res.status(403).json({ error: 'Forbidden: administrator access required' });
    return;
  }
  next();
};

export function validateBody<T extends ZodTypeAny>(schema: T): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({
        error: 'Validation failed',
        details: result.error.issues.map((i) => ({
          field: i.path.join('.') || 'body',
          message: i.message,
        })),
      });
      return;
    }
    req.body = result.data;
    next();
  };
}

export function validateQuery<T extends ZodTypeAny>(schema: T): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      res.status(400).json({
        error: 'Invalid query parameters',
        details: result.error.issues.map((i) => ({
          field: i.path.join('.') || 'query',
          message: i.message,
        })),
      });
      return;
    }
    res.locals.validatedQuery = result.data;
    next();
  };
}

export function validateParams<T extends ZodTypeAny>(schema: T): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.params);
    if (!result.success) {
      res.status(400).json({
        error: 'Invalid route parameters',
        details: result.error.issues.map((i) => ({
          field: i.path.join('.') || 'params',
          message: i.message,
        })),
      });
      return;
    }
    res.locals.validatedParams = result.data;
    next();
  };
}

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.NODE_ENV === 'test' ? 1000 : 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again shortly.' },
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'test' ? 1000 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please wait 15 minutes.' },
});

export const writeRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.NODE_ENV === 'test' ? 1000 : 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many write requests. Please slow down.' },
});

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation failed',
      details: err.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      })),
    });
    return;
  }

  logger.error('Unhandled API error', {
    method: req.method,
    path: req.path,
    errorName: err instanceof Error ? err.name : 'UnknownError',
    message: err instanceof Error ? err.message : 'Unexpected server error',
  });

  // SECURITY: Never expose internal stack traces, Prisma error details, or SQL to clients.
  res.status(500).json({
    error: 'Internal server error',
  });
}
