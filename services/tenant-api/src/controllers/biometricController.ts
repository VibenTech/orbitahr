import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { biometricDeviceService } from '../services/biometricDeviceService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

/* Field-level read policy for the biometric module — maps the Role Builder's
   catalog field ids (rbac.ts) to the wire keys biometricDeviceService returns. */
const BIOMETRIC_READ_MAP: Record<string, readonly string[]> = {
  device_name: ['name'],
  location: ['officeName', 'officeId'],
  model: ['model'],
  status: ['status'],
  last_sync: ['lastSyncAt', 'lastSeen'],
  enrolled_count: ['enrolledCount'],
};
// Structural keys the UI needs regardless of field restrictions.
const BIOMETRIC_READ_ALWAYS_KEEP = [
  'id', 'serialNumber', 'type', 'ipAddress', 'isActive', 'hasCommKey',
  'createdAt', 'updatedAt', 'deletedAt',
] as const;

function firstString(v: unknown): string | undefined {
  if (typeof v === 'string' && v.trim()) return v;
  if (Array.isArray(v) && typeof v[0] === 'string') return v[0];
  return undefined;
}

export class BiometricController {
  // GET /api/biometric
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await biometricDeviceService.list(req.user!.workspaceId!, getDb(req));
      const rule = expandFieldRule(getFieldRule(req, 'biometric', 'view'), BIOMETRIC_READ_MAP);
      res.json({ success: true, data: filterFields(rows, rule, BIOMETRIC_READ_ALWAYS_KEEP) });
    } catch (error) {
      logApiError(req, 'biometric.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load devices')));
    }
  }

  // GET /api/biometric/logs — recent punch events across all devices
  async logs(req: Request, res: Response): Promise<void> {
    try {
      const limit = firstString(req.query.limit);
      const rows = await biometricDeviceService.recentSyncLogs(req.user!.workspaceId!, limit ? Number(limit) : 50, getDb(req));
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'biometric.logs', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load sync logs')));
    }
  }

  // GET /api/biometric/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await biometricDeviceService.getById(req.params.id as string, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Device not found'));
        return;
      }
      const rule = expandFieldRule(getFieldRule(req, 'biometric', 'view'), BIOMETRIC_READ_MAP);
      res.json({ success: true, data: filterFields(row, rule, BIOMETRIC_READ_ALWAYS_KEEP) });
    } catch (error) {
      logApiError(req, 'biometric.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load device')));
    }
  }

  // POST /api/biometric
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await biometricDeviceService.create(
        {
          name: body.name,
          serialNumber: body.serialNumber,
          model: body.model,
          type: body.type,
          status: body.status,
          ipAddress: body.ipAddress,
          officeId: body.officeId,
          // ADMS communication key — hashed by the service, never read back.
          commKey: body.commKey,
          isActive: body.isActive,
        },
        req.user!.workspaceId!,
        getDb(req),
      );
      res.status(201).json({ success: true, message: 'Device registered', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to register device');
    }
  }

  // PATCH/PUT /api/biometric/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await biometricDeviceService.update(req.params.id as string, req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Device updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update device';
      res.status(message === 'Device not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // DELETE /api/biometric/:id
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await biometricDeviceService.softDelete(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Device deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete device';
      res.status(message === 'Device not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/biometric/bulk
  async bulk(req: Request, res: Response): Promise<void> {
    try {
      const ids = req.body?.ids;
      const action = req.body?.action;
      if (!Array.isArray(ids) || ids.length === 0 || ids.some((i: unknown) => typeof i !== 'string')) {
        res.status(400).json(errorResponse('ids must be a non-empty array of strings'));
        return;
      }
      if (!['delete', 'archive', 'restore'].includes(action)) {
        res.status(400).json(errorResponse('action must be delete, archive or restore'));
        return;
      }
      const count = await biometricDeviceService.bulkAction(ids, action, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'biometric.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const biometricController = new BiometricController();
export default biometricController;
