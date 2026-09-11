import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

/**
 * Guards machine-to-machine job-trigger routes (not user JWT auth).
 * Callers must resolve the tenant via X-Tenant-Slug (same as any request)
 * and additionally present X-Internal-Job-Secret matching INTERNAL_JOB_SECRET.
 */
export function requireInternalJobSecret(req: Request, res: Response, next: NextFunction): void {
  const expected = process.env['INTERNAL_JOB_SECRET'];
  if (!expected) {
    res.status(503).json({ success: false, message: 'Internal job trigger not configured' });
    return;
  }

  const provided = req.header('x-internal-job-secret');
  const providedBuf = Buffer.from(provided ?? '');
  const expectedBuf = Buffer.from(expected);
  const isValid =
    !!provided &&
    providedBuf.length === expectedBuf.length &&
    crypto.timingSafeEqual(providedBuf, expectedBuf);
  if (!isValid) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  next();
}
