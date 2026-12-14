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

/**
 * Error responder for CRUD-style controllers whose services throw plain
 * `Error('X not found')` / uniqueness errors. Historically these all mapped to
 * 400; this infers the right 4xx instead:
 *   - honors an intentional `statusCode`/`status` on the error,
 *   - Prisma P2025 (record to update/delete not found) → 404,
 *   - Prisma P2002 (unique constraint) → 409,
 *   - message matching /not found/i → 404,
 *   - message matching /already exists|duplicate|in use|conflict/i → 409,
 *   - everything else (validation / business rule) → 400.
 * The thrown message is a deliberate 4xx business message, so it is passed
 * through as-is. A genuine 5xx (carried statusCode) is redacted + logged.
 */
export function sendCrudError(
  req: Request,
  res: Response,
  err: unknown,
  fallbackMessage: string,
  context = 'controller.crud',
): void {
  const carried = err as { statusCode?: number; status?: number; code?: string } | null | undefined;
  const message = err instanceof Error ? err.message : fallbackMessage;

  let status = carried?.statusCode ?? carried?.status;
  if (status === undefined) {
    if (carried?.code === 'P2025') status = 404;
    else if (carried?.code === 'P2002') status = 409;
    // Rejected arguments: the quoted query can contain any of the words matched below.
    else if (carried instanceof Error && carried.name === 'PrismaClientValidationError') status = 400;
    else if (/not found|does not exist/i.test(message)) status = 404;
    else if (/already exists|duplicate|in use|conflict/i.test(message)) status = 409;
    else status = 400;
  }

  if (status >= 500) {
    logApiError(req, context, err);
    res.status(status).json(errorResponse(publicHttpErrorMessage(err, status, fallbackMessage), undefined, req));
    return;
  }
  res.status(status).json(errorResponse(message, undefined, req));
}
