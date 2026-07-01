import type { Request, Response } from 'express';
import { getDb } from '../utils/getDb';
import { BiometricDeviceService } from '../services/biometricDeviceService';
import { DeviceCommandService } from '../services/deviceCommandService';
import {
  BiometricAttendanceService,
  parseAttLog,
  type ProcessedEvent,
} from '../services/biometricAttendanceService';
import { logDeviceRequest, extractClientIp } from '../middleware/deviceAuth';

const deviceService = new BiometricDeviceService();
const commandService = new DeviceCommandService();
const attendanceService = new BiometricAttendanceService();

// In-process SSE client registry keyed by tenantSlug
const sseClients = new Map<string, Set<Response>>();

export function registerSseClient(slug: string, res: Response): void {
  if (!sseClients.has(slug)) sseClients.set(slug, new Set());
  sseClients.get(slug)!.add(res);
}

export function unregisterSseClient(slug: string, res: Response): void {
  sseClients.get(slug)?.delete(res);
}

function broadcastAttendanceEvent(slug: string, event: ProcessedEvent): void {
  const clients = sseClients.get(slug);
  if (!clients?.size) return;
  const payload = `data: ${JSON.stringify(event)}\n\n`;
  for (const client of clients) {
    try { client.write(payload); } catch { /* client disconnected */ }
  }
}

// ─── GET /api/biometric/iclock/cdata ────────────────────────────────────────
// Device init on boot or reconnect. Also serves as periodic heartbeat.
export const iclockInit = async (req: Request, res: Response): Promise<void> => {
  const start = Date.now();
  const db = getDb(req);
  const device = req.device!;
  const slug = req.tenant?.slug ?? '';

  // Parse optional device info from INFO query param: "firmware=...,pushver=..."
  const info = (req.query['INFO'] as string | undefined) ?? '';
  const firmware = info.match(/firmware=([^,\n]+)/i)?.[1]?.trim();
  const pushVersion = info.match(/pushver=([^,\n]+)/i)?.[1]?.trim();

  await deviceService.heartbeat(device.id, extractClientIp(req), db, { firmware, pushVersion });

  const now = Math.floor(Date.now() / 1000);
  const tz = device.timezone ?? 8;

  // iClock plain-text configuration response
  const body = [
    `GET OPTION FROM: ${device.serialNumber}`,
    `Stamp=${now}`,
    `OpStamp=${now}`,
    `ErrorDelay=30`,
    `Delay=10`,
    `TransTimes=00:00;06:00`,
    `TransInterval=1`,
    `TransFlag=TransData AttLog\tOpLog\tAttPhoto\tEnrollUser\tChkWork\tUserPic`,
    `TimeZone=${tz}`,
    `Realtime=1`,
    `Encrypt=None`,
    `ServerVersion=2.4.1 2024-01-01`,
    `PushProtVer=2.4.1 2024-01-01`,
    `CanLogIn=True`,
  ].join('\n');

  res.type('text/plain').send(body);

  await logDeviceRequest(req, db, device.id, device.serialNumber, 'HEARTBEAT', 200, Date.now() - start);
};

// ─── POST /api/biometric/iclock/cdata ───────────────────────────────────────
// Device pushes attendance records (table=ATTLOG).
export const iclockPush = async (req: Request, res: Response): Promise<void> => {
  const start = Date.now();
  const db = getDb(req);
  const device = req.device!;
  const slug = req.tenant?.slug ?? '';
  const table = (req.query['table'] as string | undefined)?.trim().toUpperCase();

  // Helper to read raw text body regardless of how express parsed it
  const rawBody: string =
    typeof req.body === 'string'
      ? req.body
      : Buffer.isBuffer(req.body)
      ? req.body.toString('utf8')
      : Object.keys(req.body ?? {}).length
      ? Object.entries(req.body).map(([k, v]) => `${k}=${v}`).join('\n')
      : '';

  // ── USERINFO push — device responding to DATA QUERY USERINFO ────────────────
  if (table === 'USERINFO') {
    // Parse tab-delimited user records: PIN=X\tName=Y\tPrivilege=Z\tCard=W\t...
    interface RawUser { pin: string; name: string; privilege: number; cardNumber?: string }
    const users: RawUser[] = [];
    for (const line of rawBody.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('table=') || trimmed.startsWith('count=')) continue;
      const fields = Object.fromEntries(
        trimmed.split('\t').filter(f => f.includes('=')).map(f => {
          const idx = f.indexOf('=');
          return [f.slice(0, idx), f.slice(idx + 1)] as [string, string];
        }),
      );
      const pin = fields['PIN']?.trim();
      if (!pin) continue;
      users.push({
        pin,
        name: fields['Name']?.trim() || pin,
        privilege: parseInt(fields['Privilege'] ?? '0', 10) || 0,
        cardNumber: fields['Card']?.trim() || undefined,
      });
    }

    // Upsert enrolled users into the biometric_enrolled_users table
    for (const u of users) {
      await (db as any).biometricEnrolledUser.upsert({
        where: { deviceId_pin: { deviceId: device.id, pin: u.pin } },
        create: { deviceId: device.id, pin: u.pin, name: u.name, privilege: u.privilege, cardNumber: u.cardNumber ?? null },
        update: { name: u.name, privilege: u.privilege, cardNumber: u.cardNumber ?? null },
      });
    }

    // Acknowledge the DATA QUERY USERINFO command
    await commandService.acknowledgeDataQueryCommand(
      device.id, 'DATA QUERY USERINFO', db,
      `${users.length} user(s) received from device`,
    );

    res.type('text/plain').send(`OK: ${users.length}`);
    await logDeviceRequest(req, db, device.id, device.serialNumber, 'USERINFO_PUSH', 200, Date.now() - start);
    return;
  }

  // ── Silently ACK non-ATTLOG tables (OPERLOG, etc.) ──────────────────────────
  if (table !== 'ATTLOG') {
    res.type('text/plain').send('OK: 0');
    return;
  }

  // ── ATTLOG push ─────────────────────────────────────────────────────────────
  const records = parseAttLog(rawBody);

  const result = await attendanceService.processRecords(device.id, records, db);

  // Acknowledge any pending DATA QUERY ATTLOG command — ZKTeco sends data here
  // instead of posting an explicit ACK to /devicecmd.
  await commandService.acknowledgeDataQueryCommand(
    device.id, 'DATA QUERY ATTLOG', db,
    `${result.stored} record(s) received (${result.duplicates} duplicate(s), ${result.linked} linked)`,
  );

  // Broadcast live events to all connected SSE clients for this tenant
  for (const event of result.events) {
    broadcastAttendanceEvent(slug, event);
  }

  res.type('text/plain').send(`OK: ${result.stored}`);

  await logDeviceRequest(
    req, db, device.id, device.serialNumber,
    'ATTENDANCE_PUSH', 200, Date.now() - start,
  );
};

// ─── GET /api/biometric/iclock/getrequest ───────────────────────────────────
// Device polls for queued commands.
export const iclockGetRequest = async (req: Request, res: Response): Promise<void> => {
  const start = Date.now();
  const db = getDb(req);
  const device = req.device!;

  const cmd = await commandService.nextPendingCommand(device.id, db);

  if (!cmd) {
    res.type('text/plain').send('OK');
  } else {
    const line = commandService.formatCommandResponse(cmd);
    res.type('text/plain').send(`${line}\n\n`);
    await logDeviceRequest(req, db, device.id, device.serialNumber, 'COMMAND_SENT', 200, Date.now() - start);
  }
};

// ─── POST /api/biometric/iclock/devicecmd ───────────────────────────────────
// Device acknowledges command execution.
export const iclockDeviceCmd = async (req: Request, res: Response): Promise<void> => {
  const start = Date.now();
  const db = getDb(req);
  const device = req.device!;

  // Device sends URL-encoded body: ID=<uuid>&Return=<code>&CMD=<name>
  // express.text() gives us a raw string — parse it manually.
  const bodyStr = typeof req.body === 'string' ? req.body : '';
  const bodyParams = bodyStr ? Object.fromEntries(new URLSearchParams(bodyStr)) : (req.body ?? {});

  // ZKTeco uses "ID" (not "CmdID") and "Return" for the code
  const cmdId = String(bodyParams['ID'] ?? bodyParams['CmdID'] ?? req.query['ID'] ?? req.query['CmdID'] ?? '').trim() || undefined;
  const returnCode = String(bodyParams['Return'] ?? bodyParams['Ret'] ?? req.query['Return'] ?? req.query['Ret'] ?? '').trim();
  const content = String(bodyParams['content'] ?? bodyParams['CMD'] ?? '');

  // Return=0 or Return=CMD_OK = success; negative numbers (e.g. -1002) = device error
  const success = returnCode === '0' || returnCode === 'CMD_OK' || returnCode === 'OK' || returnCode === '';

  if (cmdId) {
    const result = success ? `OK: ${content}` : `ERR: ${returnCode} ${content}`;
    if (success) {
      await commandService.acknowledgeCommand(cmdId, result, db);
    } else {
      await commandService.failCommand(cmdId, db);
    }
  } else {
    // Fallback: ack the most recently SENT command for this device
    await commandService.acknowledgeMostRecentSent(device.id, success, db);
  }

  res.type('text/plain').send('OK');

  await logDeviceRequest(req, db, device.id, device.serialNumber, 'COMMAND_ACK', 200, Date.now() - start);
};

// ─── GET /api/biometric/live ────────────────────────────────────────────────
// SSE endpoint for live attendance events (HR dashboard).
export const liveAttendanceStream = (req: Request, res: Response): void => {
  const slug = req.tenant?.slug ?? '';

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  // Send initial connection event
  res.write(`data: ${JSON.stringify({ type: 'connected', timestamp: new Date().toISOString() })}\n\n`);

  registerSseClient(slug, res);

  // Heartbeat ping every 30 s to keep the connection alive through proxies
  const ping = setInterval(() => {
    try { res.write(': ping\n\n'); } catch { clearInterval(ping); }
  }, 30_000);

  req.on('close', () => {
    clearInterval(ping);
    unregisterSseClient(slug, res);
  });
};
