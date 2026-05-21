import cors from 'cors';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { config } from '../config/server';
import { JobBoardSettingsService } from '../services/jobBoardSettingsService';
import { getDb } from '../utils/getDb';

const jobBoardSvc = new JobBoardSettingsService();

/** Full-path match — Career API lives under this prefix only. */
export function pathIsPublicJobs(req: Request): boolean {
  const raw = req.originalUrl ?? req.url ?? '';
  const pathOnly = raw.split('?')[0] ?? '';
  return pathOnly.startsWith('/api/public/jobs');
}

/** Skips tenant HR/API CORS so `/api/public/jobs` can use DB-backed allowlist. */
export function tenantMainCorsWithPublicJobsBypass(options: Parameters<typeof cors>[0]): RequestHandler {
  const handler = cors(options);
  return (req: Request, res: Response, next: NextFunction): void => {
    if (pathIsPublicJobs(req)) {
      next();
      return;
    }
    handler(req, res, next);
  };
}

export function buildPublicJobsCorsOptions(allowedOrigins: string[]): Parameters<typeof cors>[0] {
  return {
    origin: (origin, callback) => {
      if (allowedOrigins.length > 0) {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('Not allowed by CORS'));
        return;
      }
      // Empty allowlist: dev DX allows any origin; production locks cross-origin browsers until HR configures origins.
      if (!config.isProduction) {
        callback(null, true);
        return;
      }
      if (!origin) {
        callback(null, true);
        return;
      }
      callback(new Error('Not allowed by CORS'));
    },
    credentials: false,
    methods: ['GET', 'HEAD', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Tenant-Slug', 'X-Job-Board-Apply-Secret'],
    maxAge: 86_400,
  };
}

/**
 * Runs after `getTenantDbMiddleware`. Applies per-tenant CORS from JobBoardSettings (runtime / DB).
 */
export function publicJobsDynamicCors(): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!pathIsPublicJobs(req)) {
      next();
      return;
    }
    try {
      const db = getDb(req);
      const row = await jobBoardSvc.getOrCreate(db);
      const list = row.allowedCorsOrigins ?? [];
      cors(buildPublicJobsCorsOptions(list))(req, res, next);
    } catch (err) {
      next(err as Error);
    }
  };
}
