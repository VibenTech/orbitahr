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

// Parse a single tab-delimited ZKTeco field line into key=value pairs
function parseZkFields(line: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const segment of line.split('\t')) {
    const idx = segment.indexOf('=');
    if (idx === -1) continue;
    result[segment.slice(0, idx).trim()] = segment.slice(idx + 1).trim();
  }
  return result;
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
  await commandService.expireStuckCommands(device.id, db);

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

  // ── USERINFO / ENROLLUSER push ───────────────────────────────────────────────
  if (table === 'USERINFO' || table === 'ENROLLUSER') {
    let count = 0;
    for (const line of rawBody.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || /^(table|count)=/i.test(trimmed)) continue;
      const f = parseZkFields(trimmed);
      const pin = f['PIN'];
      if (!pin) continue;
      await (db as any).biometricEnrolledUser.upsert({
        where: { deviceId_pin: { deviceId: device.id, pin } },
        create: { deviceId: device.id, pin, name: f['Name'] || pin, privilege: parseInt(f['Privilege'] ?? '0', 10) || 0, cardNumber: f['Card'] ?? null },
        update: { name: f['Name'] || pin, privilege: parseInt(f['Privilege'] ?? '0', 10) || 0, cardNumber: f['Card'] ?? null },
      });
      count++;
    }
    await commandService.acknowledgeDataQueryCommand(device.id, 'DATA QUERY USERINFO', db, `${count} user(s) received from device`);
    res.type('text/plain').send(`OK: ${count}`);
    await logDeviceRequest(req, db, device.id, device.serialNumber, `USERINFO_PUSH(${count})`, 200, Date.now() - start);
    return;
  }

  // ── OPERLOG push — real-time enrollment/edit/delete events ──────────────────
  // ZAM70 OperType values vary: edit=2/6/7, enroll=1/3/5, delete=3/255 etc.
  // We don't filter by OperType — any line with a PIN and Name is an enrolled user.
  // Handles both Key=Value and positional tab-delimited formats.
  if (table === 'OPERLOG') {
    console.log('\n──── OPERLOG PUSH ────────────────────────────────');
    console.log('SN   :', device.serialNumber);
    console.log('Query:', JSON.stringify(req.query));
    console.log('Body :\n', JSON.stringify(rawBody));
    console.log('Lines:', rawBody.split('\n').map((l, i) => `  [${i}] ${JSON.stringify(l)}`).join('\n'));
    console.log('──────────────────────────────────────────────────\n');

    let enrolled = 0;
    for (const line of rawBody.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || /^(table|count)=/i.test(trimmed)) continue;

      let pin: string | undefined;
      let name: string | undefined;

      if (trimmed.startsWith('OPLOG ')) {
        // ZAM70 format: "OPLOG {opType}\t{PIN}\t{datetime}\t..."
        // No name is included — store PIN only; name comes from manual HRMS linking.
        const parts = trimmed.split('\t');
        pin = parts[1]?.trim();
      } else {
        // Key=Value format (other firmware): OperType=X\tPIN=Y\tName=Z\t...
        const f = parseZkFields(trimmed);
        pin  = f['PIN'] ?? f['UserID'] ?? f['UID'];
        name = f['Name'] ?? f['UserName'];
        // Positional fallback: {opType}\t{datetime}\t{adminId}\t{uid}\t{userId}\t{name}\t...
        if (!pin) {
          const parts = trimmed.split('\t');
          if (parts.length >= 6) { pin = parts[4]?.trim(); name = parts[5]?.trim(); }
        }
      }

      if (!pin || pin === '0') continue;

      // Only update name if the device sent one; don't overwrite a manually linked name with the PIN
      const existing = await (db as any).biometricEnrolledUser.findUnique({
        where: { deviceId_pin: { deviceId: device.id, pin } },
        select: { name: true },
      });
      await (db as any).biometricEnrolledUser.upsert({
        where: { deviceId_pin: { deviceId: device.id, pin } },
        create: { deviceId: device.id, pin, name: name || `PIN ${pin}` },
        update: { ...(name && name !== existing?.name ? { name } : {}) },
      });
      enrolled++;
    }
    res.type('text/plain').send('OK: 0');
    await logDeviceRequest(req, db, device.id, device.serialNumber, `OPERLOG_PUSH(enrolled:${enrolled})`, 200, Date.now() - start);
    return;
  }

  // ── ACK all other non-ATTLOG tables and log the table name for debugging ──
  if (table !== 'ATTLOG') {
    await logDeviceRequest(req, db, device.id, device.serialNumber, `PUSH_${table ?? 'UNKNOWN'}`, 200, Date.now() - start);
    res.type('text/plain').send('OK: 0');
    return;
  }

  // ── ATTLOG push ─────────────────────────────────────────────────────────────
  const records = parseAttLog(rawBody, device.timezone);

  // Enroll any user punching attendance who is not yet in the enrolled users list
  const uniquePins = Array.from(new Set(records.map(r => r.employeeCode).filter(Boolean)));
  if (uniquePins.length > 0) {
    const existingUsers = await (db as any).biometricEnrolledUser.findMany({
      where: {
        deviceId: device.id,
        pin: { in: uniquePins },
      },
      select: { pin: true },
    });
    const existingPins = new Set(existingUsers.map((u: any) => u.pin));
    const missingPins = uniquePins.filter(pin => !existingPins.has(pin));

    for (const pin of missingPins) {
      try {
        await (db as any).biometricEnrolledUser.create({
          data: {
            deviceId: device.id,
            pin,
            name: `PIN ${pin}`,
          },
        });
      } catch (err) {
        console.error(`Failed to automatically enroll pin ${pin} during ATTLOG push:`, err);
      }
    }
  }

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
