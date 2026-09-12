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
  const sn = typeof req.query.SN === 'string' ? req.query.SN.trim() : '';
  const commKey = typeof req.query.CommKey === 'string' ? req.query.CommKey.trim() : '';

  if (!sn || sn.length > 128 || !commKey || commKey.length > 128) {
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

    // Fail closed. A device row with no commKeyHash used to accept ANY CommKey,
    // so knowing only the serial number — printed on the device chassis — was
    // enough to push forged attendance punches. A device with no key configured
    // cannot authenticate; set its CommKey to enrol it.
    if (!device.commKeyHash) {
      await logDeviceRequest(req, db, device.id, sn, 'AUTH_FAILED_NO_KEY', 401);
      res.status(401).type('text/plain').send('Unauth');
      return;
    }

    const keyValid = await bcrypt.compare(commKey, device.commKeyHash);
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

/**
 * Query-string keys whose values are credentials and must never be persisted.
 * The device sends its shared secret as `?CommKey=` on every request, so logging
 * `req.query` verbatim wrote the cleartext key into BiometricDeviceLog — right
 * next to its own bcrypt hash, and on failed-auth attempts too.
 */
const REDACTED_QUERY_KEYS = new Set(['commkey', 'key', 'password', 'pwd', 'token']);

function redactQuery(query: Request['query']): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(query ?? {})) {
    out[k] = REDACTED_QUERY_KEYS.has(k.toLowerCase()) ? '[REDACTED]' : v;
  }
  return out;
}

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
        queryParams: redactQuery(req.query) as Record<string, string>,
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
