import type { Response } from 'express';

/** Standard success envelope for platform JSON APIs consumed by admin-web (see `apps/admin-web/lib/api.ts`). */
export function platformOk<T>(res: Response, data: T, status = 200): void {
  res.status(status).json({ success: true as const, data });
}

export function platformFail(
  res: Response,
  status: number,
  error: string,
  extra?: Record<string, unknown>,
): void {
  res.status(status).json({ success: false as const, error, ...extra });
}
