import type { NextFunction, Request, Response } from 'express';
import { logWarn, serializeErrorForLog } from '../lib/logger';
import { redis } from '../lib/redis';

/** Dedupe identical Redis usage-counter failures within this window (ms). */
const REDIS_USAGE_LOG_THROTTLE_MS = 60_000;
const lastRedisUsageWarnAt = new Map<string, number>();

function shouldLogRedisFailure(dedupeKey: string): boolean {
  const now = Date.now();
  const prev = lastRedisUsageWarnAt.get(dedupeKey) ?? 0;
  if (now - prev < REDIS_USAGE_LOG_THROTTLE_MS) return false;
  lastRedisUsageWarnAt.set(dedupeKey, now);
  return true;
}

function logRedisIncrFailure(op: string, err: unknown, req?: Request): void {
  const message = err instanceof Error ? err.message : String(err);
  const dedupeKey = `${op}:${message}`;
  if (!shouldLogRedisFailure(dedupeKey)) return;
  logWarn(req, 'usageCounter.redisIncrFailed', {
    op,
    error: serializeErrorForLog(err),
  });
}

const FEATURE_PATTERNS: [RegExp, string][] = [
  [/^\/api\/attendance/, 'attendance'],
  [/^\/api\/payroll/, 'payroll'],
  [/^\/api\/jobs/, 'jobs'],
  [/^\/api\/leave/, 'leave'],
  [/^\/api\/projects/, 'projects'],
  [/^\/api\/employees/, 'employees'],
  [/^\/api\/documents/, 'documents'],
  [/^\/api\/assets/, 'assets'],
  [/^\/api\/communication/, 'communication'],
];

function monthKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function usageCounter(req: Request, _res: Response, next: NextFunction): void {
  next();
  if (!redis) return;
  const slug = req.tenant?.slug;
  if (!slug) return;
  const prefix = `usage:${slug}:${monthKey()}`;
  redis.incr(`${prefix}:api`).catch((err) => logRedisIncrFailure('incr:api', err, req));
  for (const [pattern, feature] of FEATURE_PATTERNS) {
    if (pattern.test(req.path)) {
      redis.incr(`${prefix}:feat:${feature}`).catch((err) =>
        logRedisIncrFailure(`incr:feat:${feature}`, err, req));
      break;
    }
  }
}
