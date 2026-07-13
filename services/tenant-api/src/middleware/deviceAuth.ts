import type { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { getDb } from '../utils/getDb';

/**
 * iClock device authentication middleware.
 *
 * Every ZKTeco ADMS request carries:
 *   ?SN=<serial_number>&CommKey=<communication_key>
 *
 * Steps:
 *  1. Extract SN + CommKey from query string.
 *  2. Look up BiometricDevice by serialNumber in the tenant DB.
 *  3. Compare CommKey against the stored bcrypt hash.
 *  4. On success: attach device to req, update lastSeen + ipAddress + status ONLINE.
 *  5. On failure: respond with plain-text "Unauth" (ZKTeco protocol expectation).
 */
export const deviceAuth = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const sn = (req.query['SN'] as string | undefined)?.trim();
  const commKey = (req.query['CommKey'] as string | undefined)?.trim() ?? '';

  if (!sn) {
    res.status(401).type('text/plain').send('Unauth');
    return;
  }

  try {
    const db = getDb(req);

    // serialNumber is unique per WORKSPACE, not per tenant DB, so this is a
    // findFirst rather than a findUnique. The device's own row carries the
    // workspaceId that its punches get scoped to — the device never sends one.
    const device = await db.biometricDevice.findFirst({
      where: { serialNumber: sn, deletedAt: null },
    });

    if (!device || !device.isActive) {
      await logDeviceRequest(req, db, null, sn, 'AUTH_FAILED', 401);
      res.status(401).type('text/plain').send('Unauth');
      return;
    }

    // Empty commKeyHash means no password was set — any (including empty) CommKey is accepted.
    const keyValid = !device.commKeyHash || await bcrypt.compare(commKey, device.commKeyHash);
    if (!keyValid) {
      await logDeviceRequest(req, db, device.id, sn, 'AUTH_FAILED', 401);
      res.status(401).type('text/plain').send('Unauth');
      return;
    }

    // Update heartbeat fields
    const ip = extractClientIp(req);
    await db.biometricDevice.update({
      where: { id: device.id },
      data: {
        lastSeen: new Date(),
        ipAddress: ip,
        status: 'ONLINE',
      },
    });

    req.device = { ...device, ipAddress: ip, lastSeen: new Date(), status: 'ONLINE' };
    next();
  } catch (err) {
    console.error('[deviceAuth] error:', err);
    res.status(500).type('text/plain').send('ERROR');
  }
};

/** Write a structured audit log for every device request. */
export async function logDeviceRequest(
  req: Request,
  db: ReturnType<typeof getDb>,
  deviceId: string | null,
  serialNumber: string | null,
  event: string,
  responseCode: number,
  durationMs?: number,
): Promise<void> {
  try {
    const rawBody = req.method === 'POST'
      ? JSON.stringify(req.body ?? '').slice(0, 4000)
      : undefined;

    await db.biometricDeviceLog.create({
      data: {
        deviceId: deviceId ?? undefined,
        serialNumber,
        event,
        method: req.method,
        path: req.path,
        queryParams: req.query as Record<string, string>,
        rawBody,
        ipAddress: extractClientIp(req),
        responseCode,
        durationMs: durationMs ?? null,
      },
    });
  } catch {
    // Log failures are non-fatal
  }
}

export function extractClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') return forwarded.split(',')[0]!.trim();
  return req.socket?.remoteAddress ?? 'unknown';
}
