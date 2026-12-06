import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGIN: z.string().url().default('http://localhost:5173'),
  DATABASE_URL: z
    .string()
    .min(1)
    .default('postgresql://postgres:postgres@localhost:5432/ns_price_tracker?schema=public'),
  REDIS_URL: z.string().optional().default(''),
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, 'BETTER_AUTH_SECRET must be at least 32 characters')
    .default('dev-only-insecure-secret-change-me-before-production-32chars'),
  BETTER_AUTH_URL: z.string().url().default('http://localhost:4000'),
  RESEND_API_KEY: z.string().optional().default(''),
  EMAIL_FROM: z.string().default('SwitchPrice Alerts <alerts@switchprice.local>'),
  EXCHANGE_RATE_API_KEY: z.string().optional().default(''),
  PRICE_SYNC_INTERVAL_MINUTES: z.coerce.number().int().min(15).default(360),
  EXCHANGE_RATE_SYNC_INTERVAL_MINUTES: z.coerce.number().int().min(60).default(720),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const fields = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
  throw new Error(`Invalid environment configuration: ${fields}`);
}

export const env = parsed.data;

if (
  env.NODE_ENV === 'production' &&
  env.BETTER_AUTH_SECRET.includes('dev-only-insecure-secret')
) {
  throw new Error(
    'FATAL: Refusing to start in production with the default BETTER_AUTH_SECRET placeholder.',
  );
}

if (
  env.NODE_ENV === 'production' &&
  (!env.CORS_ORIGIN.startsWith('https://') || !env.BETTER_AUTH_URL.startsWith('https://'))
) {
  throw new Error(
    'FATAL: CORS_ORIGIN and BETTER_AUTH_URL must use HTTPS in production.',
  );
}
