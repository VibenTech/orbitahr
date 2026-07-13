import type { Request, Response } from 'express';
import { iclockService, parseAttlog } from '../services/iclockService';
import { logDeviceRequest } from '../middleware/deviceAuth';
import { getDb } from '../utils/getDb';
import { logApiError } from '../lib/logger';

/* ────────────────────────────────────────────────────────────────────
   iClock / ZKTeco ADMS Push SDK handlers.

   Protocol notes that drive the shape of this file:

   • Everything is plain text. The firmware does not parse JSON, and a response
     it doesn't recognise makes it retry the same payload indefinitely.
   • A non-2xx makes the device resend its whole buffer, so we ACK a batch that
     contained bad rows (they're counted in the log) rather than 500-ing and
     causing an infinite retry loop that never lands the good punches.
   • The device is authenticated by deviceAuth (SN + CommKey) — NOT by a user
     JWT. req.device is set by that middleware; there is no req.user here.
──────────────────────────────────────────────────────────────────── */

/** The device may arrive already parsed (urlencoded ACKs) or as raw text. */
function rawBody(req: Request): string {
  const body = req.body;
  if (typeof body === 'string') return body;
  if (Buffer.isBuffer(body)) return body.toString('utf8');
  return '';
}

function sendText(res: Response, status: number, text: string): void {
  res.status(status).type('text/plain').send(text);
}

/**
 * GET /api/biometric/iclock/cdata — device handshake.
 *
 * The device asks for its operating config on boot and periodically after.
 * TimeZone=0 makes it report punch times in UTC, which is what iclockService
 * assumes when parsing ATTLOG. Realtime=1 asks it to push punches as they
 * happen rather than only on a timer.
 */
export async function iclockInit(req: Request, res: Response): Promise<void> {
  const device = req.device!;
  const config = [
    `GET OPTION FROM: ${device.serialNumber}`,
    'Stamp=9999',
    'OpStamp=9999',
    'ErrorDelay=30',
    'Delay=10',
    'TransTimes=00:00;14:00',
    'TransInterval=1',
    'TransFlag=TransData AttLog OpLog EnrollUser ChgUser EnrollFP ChgFP',
    'TimeZone=0',
    'Realtime=1',
    'Encrypt=0',
  ].join('\n');

  await logDeviceRequest(req, getDb(req), device.id, device.serialNumber, 'INIT', 200);
  sendText(res, 200, config);
}

/**
 * POST /api/biometric/iclock/cdata?table=ATTLOG — punch push.
 *
 * Answers `OK: <n>`, which is the ACK the firmware waits for before clearing
 * the records from its own buffer.
 */
export async function iclockPush(req: Request, res: Response): Promise<void> {
  const device = req.device!;
  const started = Date.now();
  const table = String(req.query['table'] ?? '').toUpperCase();
  const db = getDb(req);

  try {
    // OPERLOG (door/admin events) and the various user tables aren't attendance;
    // ACK them so the device clears its buffer instead of retrying forever.
    if (table && table !== 'ATTLOG') {
      await logDeviceRequest(req, db, device.id, device.serialNumber, `PUSH_${table}`, 200, Date.now() - started);
      sendText(res, 200, 'OK');
      return;
    }

    const { punches, invalid } = parseAttlog(rawBody(req));
    const report = await iclockService.ingestPunches(device, punches, invalid, db);

    await logDeviceRequest(
      req, db, device.id, device.serialNumber,
      `PUSH_ATTLOG created=${report.created} dup=${report.duplicates} unmatched=${report.unmatched} invalid=${report.invalid}`,
      200,
      Date.now() - started,
    );

    // ZKTeco expects the count it should consider accepted.
    sendText(res, 200, `OK: ${report.created + report.duplicates + report.unmatched}`);
  } catch (error) {
    logApiError(req, 'iclock.push', error);
    await logDeviceRequest(req, db, device.id, device.serialNumber, 'PUSH_ERROR', 500, Date.now() - started);
    // A 500 makes the device retry the same buffer — correct here, because we
    // genuinely failed to store it and don't want the punches dropped.
    sendText(res, 500, 'ERROR');
  }
}

/**
 * GET /api/biometric/iclock/getrequest — command poll.
 *
 * Returns one `C:<cmdId>:<command>` line per queued command, or `OK` when the
 * queue is empty (the device treats `OK` as "nothing to do").
 */
export async function iclockGetRequest(req: Request, res: Response): Promise<void> {
  const device = req.device!;
  const db = getDb(req);

  try {
    const commands = await iclockService.takePendingCommands(device.id, db);
    if (commands.length === 0) {
      await logDeviceRequest(req, db, device.id, device.serialNumber, 'POLL_EMPTY', 200);
      sendText(res, 200, 'OK');
      return;
    }

    const payload = commands.map((c) => `C:${c.cmdId}:${c.command}`).join('\n');
    await logDeviceRequest(req, db, device.id, device.serialNumber, `POLL_SENT=${commands.length}`, 200);
    sendText(res, 200, payload);
  } catch (error) {
    logApiError(req, 'iclock.getrequest', error);
    sendText(res, 500, 'ERROR');
  }
}

/**
 * POST /api/biometric/iclock/devicecmd — command ACK.
 *
 * Body is form-encoded: `ID=<cmdId>&Return=<code>&CMD=<name>`. Express's global
 * urlencoded parser has usually already turned it into an object; fall back to
 * parsing the raw text when it hasn't.
 */
export async function iclockDeviceCmd(req: Request, res: Response): Promise<void> {
  const device = req.device!;
  const db = getDb(req);

  try {
    const body = req.body;
    const fields =
      body && typeof body === 'object' && !Buffer.isBuffer(body)
        ? (body as Record<string, string>)
        : Object.fromEntries(new URLSearchParams(rawBody(req)));

    const cmdId = Number(fields['ID']);
    const returnCode = Number(fields['Return'] ?? 0);

    if (Number.isFinite(cmdId)) {
      await iclockService.acknowledgeCommand(device.id, cmdId, Number.isFinite(returnCode) ? returnCode : -1, db);
    }

    await logDeviceRequest(req, db, device.id, device.serialNumber, `ACK id=${cmdId} return=${returnCode}`, 200);
    sendText(res, 200, 'OK');
  } catch (error) {
    logApiError(req, 'iclock.devicecmd', error);
    sendText(res, 500, 'ERROR');
  }
}
