import type { IncomingMessage } from 'node:http';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { config } from '../config/server';
import {
  authAccountRateLimitKey,
  resolveRateLimitIdentity,
  tenantIpRateLimitKey,
  userOrIpRateLimitKey,
} from './rateLimitKey';
import { createRateLimitStore } from './rateLimitStore';

/**
 * Rate limiting strategy (SEC-006 rev 2):
 *
 * Authenticated traffic is limited PER USER (keyed on the verified JWT), so a
 * whole office behind one NAT IP never shares a single bucket. Only anonymous
 * traffic (login page, public endpoints) is limited per tenant+IP — and those
 * ceilings assume many people can legitimately share an IP.
 *
 * Counters live in Redis when REDIS_URL is set (shared across instances,
 * survive restarts, fail open); otherwise in-memory.
 */
const standardMessage = (message: string) => ({ success: false, message });

// General API rate limiting — per user when authenticated, per tenant+IP otherwise
export const generalLimiter = rateLimit({
  windowMs: config.rateLimitWindowMs, // 15 minutes
  max: (req): number =>
    resolveRateLimitIdentity(req as IncomingMessage).authenticated
      ? config.rateLimitMaxPerUser
      : config.rateLimitMaxPerIp,
  message: standardMessage('Too many requests, please slow down and try again shortly.'),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req): string => userOrIpRateLimitKey(req as IncomingMessage),
  store: createRateLimitStore('general'),
  // CORS preflights carry no Authorization header and would pile into the
  // shared anonymous IP bucket — never count them. Skip communication endpoints to avoid polling blocks.
  skip: (req): boolean => {
    if (req.method === 'OPTIONS') return true;
    const url = req.originalUrl || req.url || '';
    return url.includes('/api/communication');
  },
});

// Strict limiting for auth endpoints — two tiers, both counting FAILED attempts only:
// 1. per tenant+IP+account: protects individual accounts from brute force
//    without one user's typos locking out an entire office
const authAccountLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: config.authRateLimitMaxPerAccount,
  message: standardMessage('Too many authentication attempts, please try again later.'),
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req): string => authAccountRateLimitKey(req as IncomingMessage),
  store: createRateLimitStore('auth-account'),
});

// 2. per tenant+IP flood ceiling: stops credential stuffing that sprays many
//    accounts from one address, sized so a shared office IP stays usable
const authIpFloodLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: config.authRateLimitMaxPerIp,
  message: standardMessage('Too many authentication attempts from this network, please try again later.'),
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req): string => tenantIpRateLimitKey(req as IncomingMessage),
  store: createRateLimitStore('auth-ip'),
});

// express-rate-limit ships express-4 typings; runtime is compatible with express 5
const accountLimiterHandler = authAccountLimiter as unknown as RequestHandler;
const ipFloodLimiterHandler = authIpFloodLimiter as unknown as RequestHandler;

export const authLimiter: RequestHandler = (req: Request, res: Response, next: NextFunction) => {
  accountLimiterHandler(req, res, (err?: unknown) => {
    if (err) return next(err as Error);
    ipFloodLimiterHandler(req, res, next);
  });
};

// Moderate rate limiting for sensitive operations (user creation, invites,
// admin password resets) — per acting user, so one busy HR admin can't be
// starved by colleagues on the same network
export const sensitiveLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: config.rateLimitSensitiveMax,
  message: standardMessage('Too many requests for this operation, please try again later.'),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req): string => userOrIpRateLimitKey(req as IncomingMessage),
  store: createRateLimitStore('sensitive'),
});

// Loose rate limiting for public lookups (e.g. asset tag QR scans) — per tenant+IP
export const looseLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: config.rateLimitMaxPerIp,
  message: standardMessage('Too many requests, please try again later.'),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req): string => userOrIpRateLimitKey(req as IncomingMessage),
  store: createRateLimitStore('loose'),
});

// ZKTeco device limiter — permissive (devices heartbeat ~every 60 s) but still blocks floods
export const deviceLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 18000, // 2 req/min × 15 min × headroom
  message: 'Too many requests from this device',
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req): string => tenantIpRateLimitKey(req as IncomingMessage),
  store: createRateLimitStore('device'),
  skip: () => config.isDevelopment,
});


// Count failed authentication separately from normal ADMS polling. A known
// serial cannot be brute-forced from rotating IPs, and rotating serials cannot
// evade the network bucket. Successful heartbeats do not consume either quota.
export const deviceAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (req) => Boolean((req as typeof req & Pick<Request, 'device'>).device),
  keyGenerator: (req): string => {
    const request = req as typeof req & Pick<Request, 'tenant'>;
    const sn = typeof request.query.SN === 'string' ? request.query.SN.trim() : '';
    return JSON.stringify([request.tenant?.slug ?? 'unknown', sn.slice(0, 128)]);
  },
  store: createRateLimitStore('device-auth', true),
  handler: (_req, res) => { res.status(429).type('text/plain').send('Too many authentication attempts'); },
});

export const deviceAuthIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (req) => Boolean((req as typeof req & Pick<Request, 'device'>).device),
  keyGenerator: (req): string => tenantIpRateLimitKey(req as IncomingMessage),
  store: createRateLimitStore('device-auth-ip', true),
  handler: (_req, res) => { res.status(429).type('text/plain').send('Too many authentication attempts'); },
});
