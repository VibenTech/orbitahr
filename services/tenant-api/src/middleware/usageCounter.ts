import type { NextFunction, Request, Response } from 'express';
import { redis } from '../lib/redis';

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
  void redis.incr(`${prefix}:api`);
  for (const [pattern, feature] of FEATURE_PATTERNS) {
    if (pattern.test(req.path)) {
      void redis.incr(`${prefix}:feat:${feature}`);
      break;
    }
  }
}
