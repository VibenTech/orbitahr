import type { SignOptions } from 'jsonwebtoken';
import ms from 'ms';

/**
 * Normalize and validate JWT `expiresIn` the same way `jsonwebtoken` does:
 * a positive integer is seconds; otherwise the string is parsed with `ms` (e.g. `15m`, `7d`, `2 days`).
 */
export function normalizeJwtExpiresIn(envLabel: string, raw: string): SignOptions['expiresIn'] {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) {
    throw new Error(`${envLabel} is empty or not configured`);
  }

  if (/^\d+$/.test(trimmed)) {
    const secs = Number(trimmed);
    if (!Number.isFinite(secs) || secs <= 0) {
      throw new Error(`${envLabel} must be a positive integer (seconds); got "${raw}"`);
    }
    return secs;
  }

  /** `jsonwebtoken` parses unknown duration strings with `ms`; our input is trimmed env text, not `@types/ms` template literals. */
  const duration = (ms as unknown as (value: string) => number)(trimmed);
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error(
      `${envLabel} must be a positive duration: use digits for seconds (e.g. "3600") or a string JWT accepts such as "15m" or "7d"; got "${raw}"`,
    );
  }

  return trimmed as SignOptions['expiresIn'];
}
