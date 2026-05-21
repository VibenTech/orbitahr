import type { Request } from 'express';

function serializeError(err: unknown): Record<string, unknown> {
  if (err instanceof Error) {
    return { name: err.name, message: err.message, stack: err.stack };
  }
  return { message: typeof err === 'string' ? err : JSON.stringify(err) };
}

function pickRequestFields(req?: Request): Record<string, unknown> {
  if (!req) return {};
  return {
    requestId: req.requestId,
    method: req.method,
    path: req.originalUrl ?? req.url,
    tenantSlug: req.tenant?.slug ?? req.user?.tenantSlug,
    userId: req.user?.userId,
  };
}

/**
 * One-line JSON logs for operations / grep-friendly aggregation.
 * Pass `req` whenever the handler has it so logs include request + tenant correlation.
 */
export function logApiError(
  req: Request | undefined,
  event: string,
  err: unknown,
  extra?: Record<string, unknown>,
): void {
  const payload = {
    level: 'error' as const,
    time: new Date().toISOString(),
    event,
    ...pickRequestFields(req),
    error: serializeError(err),
    ...extra,
  };
  console.error(JSON.stringify(payload));
}

/** Structured one-line warning (operations / infra). */
export function logWarn(
  req: Request | undefined,
  event: string,
  extra?: Record<string, unknown>,
): void {
  const payload = {
    level: 'warn' as const,
    time: new Date().toISOString(),
    event,
    ...pickRequestFields(req),
    ...extra,
  };
  console.warn(JSON.stringify(payload));
}

export function serializeErrorForLog(err: unknown): Record<string, unknown> {
  return serializeError(err);
}
