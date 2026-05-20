import type { IncomingMessage } from 'node:http';

/**
 * Rate-limit key: workspace slug + client IP (SEC-006).
 * Tenant routes send `X-Tenant-Slug`; without it, falls back to `unknown` (same IP still isolated per route class).
 */
export function tenantIpRateLimitKey(req: IncomingMessage): string {
  const slugRaw = req.headers['x-tenant-slug'];
  const slug =
    typeof slugRaw === 'string'
      ? slugRaw.trim()
      : Array.isArray(slugRaw)
        ? slugRaw[0]?.trim() ?? ''
        : '';
  const tenant = slug.length > 0 ? slug : 'unknown';
  const ex = req as IncomingMessage & { ip?: string };
  const ip =
    typeof ex.ip === 'string' && ex.ip.length > 0
      ? ex.ip
      : (ex.socket?.remoteAddress ?? 'unknown');
  return `${tenant}:${ip}`;
}
