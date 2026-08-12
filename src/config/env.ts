import 'dotenv/config';
import { z } from 'zod';

const booleanString = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true');

const emptyToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(200),
  SERVE_CLIENT: booleanString,
  CLIENT_DIST_PATH: z.preprocess(emptyToUndefined, z.string().optional()),
  BLOB_READ_WRITE_TOKEN: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  INITIAL_ADMIN_NAME: z.preprocess(emptyToUndefined, z.string().min(2).max(100).optional()),
  INITIAL_ADMIN_EMAIL: z.preprocess(emptyToUndefined, z.string().email().optional()),
  INITIAL_ADMIN_PASSWORD: z.preprocess(emptyToUndefined, z.string().min(10).max(128).optional()),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  throw new Error('Environment validation failed');
}

export const env = parsed.data;

function normalizeOrigin(origin: string) {
  return origin.trim().replace(/\/+$/, '');
}

export const allowedOrigins = env.CORS_ORIGIN.split(',')
  .map(normalizeOrigin)
  .filter(Boolean);

function wildcardOriginMatches(pattern: string, origin: string) {
  if (!pattern.includes('*')) return pattern === origin;

  const escaped = pattern
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '[^.]+');

  return new RegExp(`^${escaped}$`, 'i').test(origin);
}

function isVercelFrontend(origin: string) {
  const runningOnVercel = process.env.VERCEL === '1';
  if (env.NODE_ENV !== 'production' && !runningOnVercel) return false;

  try {
    const url = new URL(origin);
    return url.protocol === 'https:' && url.hostname.endsWith('.vercel.app');
  } catch {
    return false;
  }
}

export function isOriginAllowed(origin?: string) {
  if (!origin) return true;

  const normalized = normalizeOrigin(origin);

  if (allowedOrigins.includes('*')) return true;
  if (allowedOrigins.some((pattern) => wildcardOriginMatches(pattern, normalized))) return true;

  // Keep Vercel production and preview aliases working even when an alias changes.
  // Protected endpoints use Bearer JWT authorization, not cross-site session cookies.
  if (isVercelFrontend(normalized)) return true;

  return false;
}
