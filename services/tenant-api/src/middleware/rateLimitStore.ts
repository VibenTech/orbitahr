import type { IncrementResponse, Options, Store } from 'express-rate-limit';
import { redis } from '../lib/redis';

/**
 * Redis-backed fixed-window store for express-rate-limit.
 *
 * Counters live in Redis so limits are shared across API instances and survive
 * restarts. By default counters fail OPEN (credential limiters opt into fail-closed): if Redis is unreachable, requests are
 * allowed through rather than 500ing the whole API — the limiter is a shield,
 * not a single point of failure.
 */
const INCREMENT_SCRIPT = `
local hits = redis.call('INCR', KEYS[1])
if hits == 1 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
end
return { hits, redis.call('PTTL', KEYS[1]) }
`;

class RedisRateLimitStore implements Store {
  // Shared backing store — hits from other instances count too
  localKeys = false;
  private windowMs = 15 * 60 * 1000;
  // express-rate-limit uses `prefix` to distinguish independent shared stores
  // during its double-count validation. Keep the same prefix in Redis and in
  // that validation so separate limiter classes may safely use the same key.
  readonly prefix: string;

  constructor(prefix: string, private readonly failClosed = false) {
    this.prefix = `rl:${prefix}:`;
  }

  init(options: Options): void {
    this.windowMs = options.windowMs;
  }

  async increment(key: string): Promise<IncrementResponse> {
    try {
      const result = (await redis!.eval(
        INCREMENT_SCRIPT,
        1,
        this.prefix + key,
        String(this.windowMs),
      )) as [number, number];
      const [totalHits, pttl] = result;
      return {
        totalHits,
        resetTime: new Date(Date.now() + (pttl > 0 ? pttl : this.windowMs)),
      };
    } catch (error) {
      if (this.failClosed) throw error;
      // Fail open — never block traffic because the limiter backend is down
      return { totalHits: 1, resetTime: new Date(Date.now() + this.windowMs) };
    }
  }

  async decrement(key: string): Promise<void> {
    try {
      await redis!.decr(this.prefix + key);
    } catch {
      // Fail open
    }
  }

  async resetKey(key: string): Promise<void> {
    try {
      await redis!.del(this.prefix + key);
    } catch {
      // Fail open
    }
  }
}

/**
 * Returns a Redis store when REDIS_URL is configured, otherwise undefined so
 * express-rate-limit falls back to its in-memory store (single-instance dev).
 * Each limiter gets its own prefix so buckets never collide.
 */
export function createRateLimitStore(prefix: string, failClosed = false): Store | undefined {
  return redis ? new RedisRateLimitStore(prefix, failClosed) : undefined;
}
