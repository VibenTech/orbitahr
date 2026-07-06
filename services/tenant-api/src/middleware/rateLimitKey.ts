import type { IncomingMessage } from 'node:http';
import { ipKeyGenerator } from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { config } from '../config/server';

/**
 * Rate-limit key: workspace slug + client IP (SEC-006).
 * Tenant routes send `X-Tenant-Slug`; without it, falls back to `unknown` (same IP still isolated per route class).
 * IPv4 keys on the address; IPv6 keys on the /56 subnet (via ipKeyGenerator) so
 * address rotation within one allocation can't be used to reset the bucket.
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
  const rawIp =
    typeof ex.ip === 'string' && ex.ip.length > 0
      ? ex.ip
      : ex.socket?.remoteAddress;
  const ip = rawIp ? ipKeyGenerator(rawIp) : 'unknown';
  return `${tenant}:${ip}`;
}

export interface RateLimitIdentity {
  /** Bucket key — `user:<tenant>:<userId>` when authenticated, `ip:<tenant>:<ip>` otherwise. */
  key: string;
  /** True when the request carried a valid, signature-verified tenant JWT. */
  authenticated: boolean;
}

const IDENTITY_CACHE = Symbol('rateLimitIdentity');

/**
 * Resolves who a request should be rate-limited as (SEC-006 rev 2).
 *
 * Authenticated requests are keyed per USER, not per IP — an office of 100
 * employees behind one NAT gets 100 independent buckets instead of sharing
 * one. The JWT signature is verified (cheap HMAC) so a forged token cannot
 * mint fresh buckets to escape the anonymous per-IP limit; invalid or expired
 * tokens fall back to the IP bucket.
 *
 * Memoized per request because both keyGenerator and the dynamic max consult it.
 */
export function resolveRateLimitIdentity(req: IncomingMessage): RateLimitIdentity {
  const cache = req as IncomingMessage & { [IDENTITY_CACHE]?: RateLimitIdentity };
  if (cache[IDENTITY_CACHE]) return cache[IDENTITY_CACHE];

  let identity: RateLimitIdentity | undefined;
  const authHeader = req.headers.authorization;
  const match = typeof authHeader === 'string' ? /^Bearer\s+(\S+)/i.exec(authHeader.trim()) : null;
  if (match) {
    try {
      const decoded = jwt.verify(match[1]!, config.jwtSecret) as {
        userId?: unknown;
        tenantSlug?: unknown;
      };
      if (typeof decoded.userId === 'string' && decoded.userId.length > 0) {
        const tenant =
          typeof decoded.tenantSlug === 'string' && decoded.tenantSlug.length > 0
            ? decoded.tenantSlug
            : 'unknown';
        identity = { key: `user:${tenant}:${decoded.userId}`, authenticated: true };
      }
    } catch {
      // Invalid/expired token — treat as anonymous
    }
  }

  identity ??= { key: `ip:${tenantIpRateLimitKey(req)}`, authenticated: false };
  cache[IDENTITY_CACHE] = identity;
  return identity;
}

/** keyGenerator: per-user bucket for authenticated traffic, per-IP for anonymous. */
export function userOrIpRateLimitKey(req: IncomingMessage): string {
  return resolveRateLimitIdentity(req).key;
}

/**
 * Key for login-style endpoints: tenant + IP + target account, so one
 * brute-forced account can't exhaust the bucket for a whole office NAT,
 * and one office typo-storm can't lock out unrelated accounts.
 * Falls back to tenant + IP when no account is identifiable.
 */
export function authAccountRateLimitKey(req: IncomingMessage): string {
  const body = (req as IncomingMessage & { body?: { email?: unknown } }).body;
  const email =
    typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  return email
    ? `${tenantIpRateLimitKey(req)}:${email}`
    : tenantIpRateLimitKey(req);
}
