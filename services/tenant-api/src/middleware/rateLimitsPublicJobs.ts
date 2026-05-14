import type { Request } from 'express';
import rateLimit from 'express-rate-limit';

function tenantKeyedIp(req: Request): string {
  const slugRaw = req.headers['x-tenant-slug'];
  const slug = typeof slugRaw === 'string' ? slugRaw : slugRaw?.[0] ?? 'unknown';
  return `${slug}:${req.ip ?? 'unknown'}`;
}

/** Read-heavy catalog & listings */
export const publicJobsReadLimiter = rateLimit({
  windowMs: 60_000,
  max: Number(process.env['PUBLIC_JOBS_READ_MAX_PER_MIN'] ?? 120),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: tenantKeyedIp,
  message: { success: false, message: 'Too many requests. Try again shortly.' },
});

/** Single documentation root */
export const publicJobsDocsLimiter = rateLimit({
  windowMs: 60_000,
  max: Number(process.env['PUBLIC_JOBS_DOCS_MAX_PER_MIN'] ?? 30),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: tenantKeyedIp,
  message: { success: false, message: 'Too many documentation requests.' },
});

export const publicJobsApplyLimiter = rateLimit({
  windowMs: 60 * 60_000,
  max: Number(process.env['PUBLIC_JOBS_APPLY_MAX_PER_HOUR'] ?? 30),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: tenantKeyedIp,
  message: { success: false, message: 'Too many applications from this network. Try again later.' },
});
