import { Redis } from 'ioredis';
import { env } from './env.js';
import { logger } from './logger.js';

export function isRedisConfigured(): boolean {
  return Boolean(env.REDIS_URL && env.REDIS_URL.trim().length > 0);
}

/**
 * Validates Redis URL security settings in production.
 * Refuses unauthenticated Redis URLs in production.
 */
export function assertSecureRedisConfig(redisUrl: string): void {
  const parsed = new URL(redisUrl);
  if (parsed.protocol !== 'redis:' && parsed.protocol !== 'rediss:') {
    throw new Error(`Unsupported REDIS_URL protocol: ${parsed.protocol}`);
  }
  if (env.NODE_ENV === 'production' && !parsed.password) {
    throw new Error('FATAL: REDIS_URL must include authentication credentials in production.');
  }
}

export function createRedisConnection(purpose: 'queue' | 'worker' | 'cache'): Redis {
  if (!isRedisConfigured()) {
    throw new Error('REDIS_URL is not configured');
  }
  assertSecureRedisConfig(env.REDIS_URL);

  const client = new Redis(env.REDIS_URL, {
    // Required by BullMQ for blocking commands
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    lazyConnect: purpose === 'cache',
    retryStrategy(times) {
      return Math.min(times * 500, 10_000);
    },
  });

  client.on('error', (err) => {
    logger.warn('Redis connection error', {
      purpose,
      message: err.message,
    });
  });

  return client;
}
