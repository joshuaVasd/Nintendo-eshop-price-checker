import type { RequestHandler } from 'express';
import type { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { createRedisConnection, isRedisConfigured } from '../config/redis.js';

let cacheClient: Redis | null = null;

function getCacheClient(): Redis | null {
  if (!isRedisConfigured() || env.NODE_ENV === 'test') return null;
  if (!cacheClient) {
    try {
      cacheClient = createRedisConnection('cache');
    } catch {
      return null;
    }
  }
  return cacheClient;
}

/**
 * Lightweight, fail-open Redis response cache strictly for PUBLIC read-only GET routes.
 * SECURITY: Never attach this middleware to authenticated or user-private routes.
 */
export function publicResponseCache(ttlSeconds: number): RequestHandler {
  return async (req, res, next) => {
    if (req.method !== 'GET') {
      next();
      return;
    }

    res.setHeader(
      'Cache-Control',
      `public, max-age=${Math.min(ttlSeconds, 60)}, stale-while-revalidate=${ttlSeconds}`,
    );

    const client = getCacheClient();
    if (!client || client.status !== 'ready') {
      next();
      return;
    }

    const cacheKey = `pubcache:v1:${req.originalUrl}`;
    try {
      const hit = await Promise.race([
        client.get(cacheKey),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 300)),
      ]);
      if (hit) {
        res.setHeader('X-Cache', 'HIT');
        res.type('application/json').send(hit);
        return;
      }
    } catch {
      // Fail open: never block website traffic on cache errors
    }

    const originalJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      if (res.statusCode >= 200 && res.statusCode < 300 && client.status === 'ready') {
        const serialized = JSON.stringify(body);
        void client.set(cacheKey, serialized, 'EX', ttlSeconds).catch(() => undefined);
      }
      res.setHeader('X-Cache', 'MISS');
      return originalJson(body);
    }) as typeof res.json;

    next();
  };
}
