import type { IncomingMessage } from 'node:http';
import rateLimit from 'express-rate-limit';
import { config } from '../config/server';
import { tenantIpRateLimitKey } from './rateLimitKey';

// Development-friendly rate limiter
export const devLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10000, // Very high limit for development
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req): string => tenantIpRateLimitKey(req as IncomingMessage),
});

// General API rate limiting
export const generalLimiter = rateLimit({
  windowMs: config.rateLimitWindowMs, // 15 minutes
  max: config.rateLimitMaxRequests, // limit each IP to requests per windowMs
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req): string => tenantIpRateLimitKey(req as IncomingMessage),
  // Development already uses a high RATE_LIMIT_MAX_REQUESTS cap; never bypass limits
  // for loopback — misconfigured NODE_ENV or local abuse testing should still hit the limiter.
});

// Strict rate limiting for auth endpoints
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 60, // 60 attempts per 15 min per IP (failed attempts only)
  message: {
    success: false,
    message: 'Too many authentication attempts, please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true, // Don't count successful requests
  keyGenerator: (req): string => tenantIpRateLimitKey(req as IncomingMessage),
});

// Moderate rate limiting for sensitive operations
export const sensitiveLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per 15 min per IP
  message: {
    success: false,
    message: 'Too many requests for this operation, please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req): string => tenantIpRateLimitKey(req as IncomingMessage),
});

// Loose rate limiting for general operations
export const looseLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // 1000 requests per 15 min per IP
  message: {
    success: false,
    message: 'Too many requests, please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req): string => tenantIpRateLimitKey(req as IncomingMessage),
});

// ZKTeco device limiter — permissive (devices heartbeat ~every 60 s) but still blocks floods
export const deviceLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1800, // 2 req/min × 15 min × headroom
  message: 'Too many requests from this device',
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req): string => tenantIpRateLimitKey(req as IncomingMessage),
  skip: () => config.isDevelopment,
});
