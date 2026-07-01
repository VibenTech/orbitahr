import type { Request, Response } from 'express';
import { getDb } from '../utils/getDb';
import { ResponseHelper } from '../utils/response';
import { BiometricDeviceService } from '../services/biometricDeviceService';
import { DeviceCommandService, type CommandType } from '../services/deviceCommandService';
import { BiometricAttendanceService } from '../services/biometricAttendanceService';

const deviceService = new BiometricDeviceService();
const commandService = new DeviceCommandService();
const attendanceService = new BiometricAttendanceService();

// ─── Devices ─────────────────────────────────────────────────────────────────

export const listDevices = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const devices = await deviceService.listDevices(db);
    ResponseHelper.success(res, 'Devices retrieved', devices);
  } catch (err) {
    ResponseHelper.internalError(res, 'Failed to retrieve devices');
  }
};

export const getDevice = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const device = await deviceService.getDevice(req.params['id'] as string, db);
    if (!device) { ResponseHelper.notFound(res, 'Device not found'); return; }
    ResponseHelper.success(res, 'Device retrieved', device);
  } catch {
    ResponseHelper.internalError(res);
  }
};

export const registerDevice = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const { name, serialNumber, model, location, commKey, timezone } = req.body;
    const device = await deviceService.registerDevice(
      { name, serialNumber, model, location, commKey, timezone },
      db,
    );
    ResponseHelper.created(res, 'Device registered successfully', device);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to register device';
    ResponseHelper.error(res, msg, msg.includes('already registered') ? 409 : 400);
  }
};

export const updateDevice = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const device = await deviceService.updateDevice(req.params['id'] as string, req.body, db);
    ResponseHelper.success(res, 'Device updated', device);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to update device';
    ResponseHelper.error(res, msg, msg.includes('not found') ? 404 : 400);
  }
};

export const deleteDevice = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    await deviceService.deleteDevice(req.params['id'] as string, db);
    ResponseHelper.success(res, 'Device deleted');
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to delete device';
    ResponseHelper.error(res, msg, msg.includes('not found') ? 404 : 400);
  }
};

export const getOnlineDevices = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const devices = await deviceService.getOnlineDevices(db);
    ResponseHelper.success(res, 'Online devices retrieved', devices);
  } catch {
    ResponseHelper.internalError(res);
  }
};

// ─── Device Logs (Console) ───────────────────────────────────────────────────

export const getDeviceLogs = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const page = Math.max(1, parseInt(String(req.query['page'] ?? '1')));
    const limit = Math.min(200, Math.max(1, parseInt(String(req.query['limit'] ?? '50'))));
    const result = await deviceService.getDeviceLogs(req.params['id'] as string, page, limit, db);
    res.json({ success: true, message: 'Logs retrieved', ...result });
  } catch {
    ResponseHelper.internalError(res);
  }
};

/** Recent logs for the live console — last N entries across all or one device. */
export const getRecentLogs = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const limit = Math.min(200, parseInt(String(req.query['limit'] ?? '100')));
    const deviceId = req.query['deviceId'] as string | undefined;
    const logs = await deviceService.getRecentLogs(limit, db, deviceId);
    ResponseHelper.success(res, 'Recent logs retrieved', logs);
  } catch {
    ResponseHelper.internalError(res);
  }
};

// ─── Commands ────────────────────────────────────────────────────────────────

export const sendCommand = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const { command, params } = req.body as { command: CommandType; params?: Record<string, unknown> };
    const cmd = await commandService.enqueueCommand(
      { deviceId: req.params['id'] as string, command, params },
      db,
    );
    ResponseHelper.created(res, 'Command queued', cmd);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to queue command';
    ResponseHelper.error(res, msg);
  }
};

export const listCommands = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const page = Math.max(1, parseInt(String(req.query['page'] ?? '1')));
    const limit = Math.min(100, parseInt(String(req.query['limit'] ?? '20')));
    const status = req.query['status'] as any;
    const result = await commandService.listCommands(req.params['id'] as string, status, page, limit, db);
    res.json({ success: true, message: 'Commands retrieved', ...result });
  } catch {
    ResponseHelper.internalError(res);
  }
};

// ─── Attendance Logs ─────────────────────────────────────────────────────────

export const getBiometricAttendance = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const page = Math.max(1, parseInt(String(req.query['page'] ?? '1')));
    const limit = Math.min(100, parseInt(String(req.query['limit'] ?? '20')));
    const filters = {
      deviceId: req.query['deviceId'] as string | undefined,
      userId: req.query['userId'] as string | undefined,
      from: req.query['from'] ? new Date(req.query['from'] as string) : undefined,
      to: req.query['to'] ? new Date(req.query['to'] as string) : undefined,
    };
    const result = await attendanceService.getAttendanceLogs(page, limit, db, filters);
    res.json({ success: true, message: 'Attendance logs retrieved', ...result });
  } catch {
    ResponseHelper.internalError(res);
  }
};

// ─── Employee Linking ────────────────────────────────────────────────────────

export const getUnlinkedEmployees = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const users = await attendanceService.getUnlinkedUsers(db);
    ResponseHelper.success(res, 'Unlinked employees retrieved', users);
  } catch {
    ResponseHelper.internalError(res);
  }
};

export const linkEmployee = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const { biometricId } = req.body;
    const user = await attendanceService.linkEmployee(req.params['userId'] as string, biometricId, db);
    ResponseHelper.success(res, 'Employee linked to biometric device', user);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to link employee';
    ResponseHelper.error(res, msg);
  }
};

export const unlinkEmployee = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const user = await attendanceService.unlinkEmployee(req.params['userId'] as string, db);
    ResponseHelper.success(res, 'Employee unlinked from biometric device', user);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to unlink employee';
    ResponseHelper.error(res, msg);
  }
};

// ─── Device Settings (configuration guide info) ─────────────────────────────

export const getDeviceSettings = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const device = await deviceService.getDevice(req.params['id'] as string, db);
    if (!device) { ResponseHelper.notFound(res, 'Device not found'); return; }

    const slug = req.tenant?.slug ?? '';
    const hostRaw = req.headers['x-forwarded-host'] ?? req.headers['host'] ?? 'your-workspace.orbitahr.app';
    const host = (Array.isArray(hostRaw) ? hostRaw[0] : hostRaw) ?? 'your-workspace.orbitahr.app';

    // Return setup guide values — commKey is never returned (stored as hash)
    ResponseHelper.success(res, 'Device settings retrieved', {
      device: {
        id: device.id,
        name: device.name,
        serialNumber: device.serialNumber,
        model: device.model,
        location: device.location,
        timezone: device.timezone,
        status: device.status,
        lastSeen: device.lastSeen,
        isActive: device.isActive,
        firmware: device.firmware,
        pushVersion: device.pushVersion,
        ipAddress: device.ipAddress,
      },
      setupGuide: {
        serverAddress: host.split(':')[0],
        serverPort: 443,
        serverPath: `/api/biometric/iclock`,
        protocol: 'HTTPS',
        admsPath: `/api/biometric/iclock`,
        heartbeatInterval: 60,
        deviceSerialNumber: device.serialNumber,
        menuPath: [
          'Menu',
          '→ Communication',
          '→ ADMS / Push',
          '→ Enable ADMS: ON',
          `→ Server Address: ${host.split(':')[0]}`,
          '→ Server Port: 443',
          '→ Enable HTTPS: ON',
          `→ Server Path: /api/biometric/iclock`,
          '→ Heartbeat Interval: 60 (seconds)',
          '→ Communication Password: (the key you entered when registering)',
          '→ Save → Restart Device',
        ],
        notes: [
          'The Serial Number displayed in the device menu must match the value registered in OrbitaHR.',
          'After saving, restart the device. It will appear Online within ~60 seconds.',
          'The Communication Password must match exactly — it is case-sensitive.',
          'To re-generate the communication key, edit the device in OrbitaHR and enter a new key, then re-configure the device.',
        ],
      },
    });
  } catch {
    ResponseHelper.internalError(res);
  }
};
