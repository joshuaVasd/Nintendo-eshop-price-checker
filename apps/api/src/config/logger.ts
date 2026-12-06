const REDACTED_KEYS = new Set([
  'password',
  'passwordhash',
  'token',
  'accesstoken',
  'refreshtoken',
  'idtoken',
  'secret',
  'authorization',
  'cookie',
  'set-cookie',
  'apikey',
  'database_url',
  'redis_url',
  'resend_api_key',
  'better_auth_secret',
]);

function sanitizeMeta(value: unknown, depth = 0): unknown {
  if (depth > 4 || value === null || value === undefined) return value;
  if (typeof value === 'string') {
    // Redact credential-bearing URLs and inline key=value secret patterns in error messages
    return value
      .replace(/:\/\/[^:@\s]+:[^@\s]+@/g, '://[REDACTED]@')
      .replace(
        /\b(password|passwd|secret|token|apikey|api_key|authorization)\s*[:=]\s*[^\s,;]+/gi,
        '$1=[REDACTED]',
      );
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeMeta(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (REDACTED_KEYS.has(key.toLowerCase())) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = sanitizeMeta(val, depth + 1);
      }
    }
    return out;
  }
  return value;
}

export const logger = {
  info(message: string, meta?: Record<string, unknown>) {
    console.info(
      JSON.stringify({
        level: 'info',
        time: new Date().toISOString(),
        message,
        ...(meta ? { meta: sanitizeMeta(meta) } : {}),
      }),
    );
  },
  warn(message: string, meta?: Record<string, unknown>) {
    console.warn(
      JSON.stringify({
        level: 'warn',
        time: new Date().toISOString(),
        message,
        ...(meta ? { meta: sanitizeMeta(meta) } : {}),
      }),
    );
  },
  error(message: string, meta?: Record<string, unknown>) {
    console.error(
      JSON.stringify({
        level: 'error',
        time: new Date().toISOString(),
        message,
        ...(meta ? { meta: sanitizeMeta(meta) } : {}),
      }),
    );
  },
};
