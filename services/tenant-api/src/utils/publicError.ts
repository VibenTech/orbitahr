import { config } from '../config/server';

/** Client-facing message for 500s — never leaks internal details in production. */
export function publicServerErrorMessage(err: unknown, fallback: string): string {
  if (config.nodeEnv !== 'production' && err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

/**
 * JSON error body when status may be 4xx or 5xx: redacts server errors in production,
 * preserves intentional 4xx messages (e.g. "Not found").
 */
export function publicHttpErrorMessage(err: unknown, statusCode: number, fallback: string): string {
  if (statusCode >= 500) {
    return publicServerErrorMessage(err, fallback);
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}
