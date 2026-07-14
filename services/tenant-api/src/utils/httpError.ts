import type { Request, Response } from 'express';
import { errorResponse } from './response';
import { publicHttpErrorMessage } from './publicError';
import { logApiError } from '../lib/logger';

/**
 * Shared controller error responder — generalizes the per-controller
 * `const status = err.statusCode || 500; res.status(status).json(...)` pattern
 * (introduced ad-hoc in Phase 6) into one place.
 *
 * Honors an intentional HTTP status carried on the thrown error (`statusCode`
 * or `status`), defaulting to 500. Redacts 5xx detail in production via
 * `publicHttpErrorMessage` while preserving deliberate 4xx messages, and logs
 * 5xx (unexpected) errors so they aren't swallowed. Attaches `requestId` when
 * available.
 *
 * Usage in a controller catch block:
 *   } catch (err) {
 *     sendControllerError(req, res, err, 'Failed to create disciplinary action');
 *   }
 */
export function sendControllerError(
  req: Request,
  res: Response,
  err: unknown,
  fallbackMessage: string,
  context = 'controller.error',
): void {
  const carried = err as { statusCode?: number; status?: number } | null | undefined;
  const status = carried?.statusCode ?? carried?.status ?? 500;
  if (status >= 500) {
    logApiError(req, context, err);
  }
  res.status(status).json(errorResponse(publicHttpErrorMessage(err, status, fallbackMessage), undefined, req));
}
