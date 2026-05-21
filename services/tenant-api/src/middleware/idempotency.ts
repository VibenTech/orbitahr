import type { NextFunction, Request, Response } from 'express';
import { redis } from '../lib/redis';

/** Idempotency-Key TTL (seconds) — QA-003 */
const DEFAULT_TTL_SEC = 24 * 60 * 60;
const HEADER_MAX_CHARS = 200;

function normalizeIdempotencyKey(raw: string): string | null {
  const t = raw.trim();
  if (!t) return null;
  return t.length > HEADER_MAX_CHARS ? t.slice(0, HEADER_MAX_CHARS) : t;
}

/**
 * When Redis is unavailable, this middleware is a no-op (calls `next()` immediately).
 *
 * Wired on **leave** `POST .../requests` and **payroll** `POST /` + `POST /generate`
 * (`services/tenant-api/src/routes/leave.ts`, `routes/payroll.ts`). Not applied to
 * `/process` (explicit scope).
 */
export function idempotencyResponseCache(ttlSeconds: number = DEFAULT_TTL_SEC) {
  const client = redis;
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!client || req.method !== 'POST') {
      next();
      return;
    }

    const rawHeader =
      typeof req.headers['idempotency-key'] === 'string'
        ? req.headers['idempotency-key']
        : Array.isArray(req.headers['idempotency-key'])
          ? req.headers['idempotency-key'][0]
          : undefined;

    const idemKey = rawHeader ? normalizeIdempotencyKey(rawHeader) : null;
    if (!idemKey) {
      next();
      return;
    }

    const slug = req.tenant?.slug;
    const userId = req.user?.userId;
    if (!slug || !userId) {
      next();
      return;
    }

    const routeKey = `${req.baseUrl}${req.path}`;
    const redisKey = `idempotency:v1:${slug}:${userId}:${routeKey}:${idemKey}`;

    client
      .get(redisKey)
      .then((cached) => {
        if (cached) {
          try {
            const parsed = JSON.parse(cached) as { statusCode: number; body: unknown };
            res.status(parsed.statusCode).json(parsed.body);
            return;
          } catch {
            /* fall through to normal handling */
          }
        }

        let capturedBody: unknown;
        const origJson = res.json.bind(res);
        res.json = function idempotencyJsonWrapper(body: unknown) {
          capturedBody = body;
          return origJson(body);
        };

        res.once('finish', () => {
          if (res.statusCode < 200 || res.statusCode >= 300) return;
          if (capturedBody === undefined) return;
          void client
            .setex(redisKey, ttlSeconds, JSON.stringify({ statusCode: res.statusCode, body: capturedBody }))
            .catch(() => {
              /* ignore cache write failures */
            });
        });

        next();
      })
      .catch(() => {
        next();
      });
  };
}
