import type { Request, Response } from 'express';
import { leaveEncashmentService, type EncashmentViewer } from '../services/leaveEncashmentService';
import { auditService } from '../services/auditService';
import { resolveWidestScope } from '../utils/permissionScope';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

async function viewerFor(req: Request, action: string): Promise<EncashmentViewer> {
  const user = req.user!;
  if (user.isSuperAdmin) return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: 'all' };
  const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'leave-encashment', action, getDb(req));
  return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: scope ?? 'own' };
}

export class LeaveEncashmentController {
  // GET /api/leave-encashment
  async list(req: Request, res: Response): Promise<void> {
    try {
      const viewer = await viewerFor(req, 'view');
      const rows = await leaveEncashmentService.list(
        {
          employeeId: typeof req.query.employeeId === 'string' ? req.query.employeeId : undefined,
          status: typeof req.query.status === 'string' ? req.query.status : undefined,
        },
        viewer,
        req.user!.workspaceId!,
        getDb(req),
      );
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'leave-encashment.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load leave encashment requests')));
    }
  }

  // GET /api/leave-encashment/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const viewer = await viewerFor(req, 'view');
      const row = await leaveEncashmentService.getById(req.params.id as string, viewer, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Encashment request not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'leave-encashment.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load encashment request')));
    }
  }

  // POST /api/leave-encashment
  async create(req: Request, res: Response): Promise<void> {
    try {
      const user = req.user!;
      const body = req.body ?? {};
      const db = getDb(req);

      if (body.employeeId && body.employeeId !== user.employeeId && !user.isSuperAdmin) {
        const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'leave-encashment', 'create', db);
        if (!scope || scope === 'own') {
          res.status(403).json(errorResponse('You can only create encashment requests for yourself'));
          return;
        }

        const targetEmp = await db.employee.findUnique({
          where: { id: body.employeeId },
          select: { id: true, managerId: true, departmentId: true, workspaceId: true },
        });

        if (!targetEmp || targetEmp.workspaceId !== user.workspaceId) {
          res.status(404).json(errorResponse('Target employee not found'));
          return;
        }

        if (scope === 'team' && targetEmp.managerId !== user.employeeId && targetEmp.id !== user.employeeId) {
          res.status(403).json(errorResponse('Access denied: Target employee is not in your direct team'));
          return;
        }

        if (scope === 'department' && targetEmp.departmentId !== user.departmentId && targetEmp.id !== user.employeeId) {
          res.status(403).json(errorResponse('Access denied: Target employee is not in your department'));
          return;
        }
      }

      const row = await leaveEncashmentService.create(
        {
          employeeId: body.employeeId,
          leaveTypeId: body.leaveTypeId,
          days: Number(body.days),
          ratePerDay: Number(body.ratePerDay ?? body.rate),
          notes: typeof body.notes === 'string' ? body.notes : undefined,
          requestedDate: typeof body.requestedDate === 'string' ? body.requestedDate : undefined,
        },
        user.employeeId ?? '',
        user.workspaceId!,
        db,
      );
      auditService
        .log(db, auditService.fromReq(req), 'Create', 'LeaveEncashment', row.id, `Requested encashment: ${row.days} day(s)`)
        .catch((err) => logApiError(req, 'auditService.log.create', err));
      res.status(201).json({ success: true, message: 'Encashment request created', data: row });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to create encashment request'));
    }
  }

  // PATCH/PUT /api/leave-encashment/:id — generic status-change entry point
  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const db = getDb(req);
      const row = await leaveEncashmentService.update(id, req.body ?? {}, req.user!.workspaceId!, db);
      auditService
        .log(db, auditService.fromReq(req), 'Update', 'LeaveEncashment', id, `Encashment set to ${row.status}`)
        .catch((err) => logApiError(req, 'auditService.log.update', err));
      res.json({ success: true, message: 'Encashment request updated', data: row });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to update encashment request'));
    }
  }

  // POST /api/leave-encashment/:id/approve | reject
  async transition(req: Request, res: Response, next: 'APPROVED' | 'REJECTED'): Promise<void> {
    try {
      const id = req.params.id as string;
      const db = getDb(req);
      const row = await leaveEncashmentService.transitionStatus(id, next, req.user!.workspaceId!, db);
      auditService
        .log(db, auditService.fromReq(req), 'Update', 'LeaveEncashment', id, `Encashment ${next.toLowerCase()}`)
        .catch((err) => logApiError(req, 'auditService.log.transition', err));
      res.json({ success: true, message: `Encashment request ${next.toLowerCase()}`, data: row });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to update encashment status'));
    }
  }

  // POST /api/leave-encashment/:id/cancel — self-service, PENDING only
  async cancel(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await leaveEncashmentService.cancel(id, req.user!.employeeId ?? '', req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Encashment request cancelled', data: { id } });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to cancel encashment request'));
    }
  }

  // DELETE /api/leave-encashment/:id — HR/Admin hard-soft delete
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const viewer = await viewerFor(req, 'delete');
      const permitted = await leaveEncashmentService.idsInScope([id], viewer, req.user!.workspaceId!, getDb(req));
      if (permitted.length === 0) {
        res.status(403).json(errorResponse('Access denied: encashment request out of scope'));
        return;
      }
      await leaveEncashmentService.bulkAction(permitted, 'delete', req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Encashment request deleted', data: { id } });
    } catch (error) {
      logApiError(req, 'leave-encashment.remove', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to delete encashment request')));
    }
  }

  // POST /api/leave-encashment/bulk — { ids, action }
  async bulk(req: Request, res: Response): Promise<void> {
    try {
      const ids = req.body?.ids;
      const action = req.body?.action;
      if (!Array.isArray(ids) || ids.length === 0 || ids.some((i: unknown) => typeof i !== 'string')) {
        res.status(400).json(errorResponse('ids must be a non-empty array of strings'));
        return;
      }
      const allowedActions = ['delete', 'archive', 'restore', 'approve', 'reject'];
      if (!allowedActions.includes(action)) {
        res.status(400).json(errorResponse('action must be delete, archive, restore, approve or reject'));
        return;
      }
      
      const requiredPermissionAction = ['approve', 'reject'].includes(action)
        ? 'approve'
        : action === 'delete'
        ? 'delete'
        : 'edit';
      const viewer = await viewerFor(req, requiredPermissionAction);
      const permitted = await leaveEncashmentService.idsInScope(ids, viewer, req.user!.workspaceId!, getDb(req));
      if (permitted.length === 0) {
        res.status(403).json(errorResponse('Access denied: no selected records are in your scope'));
        return;
      }
      const count = await leaveEncashmentService.bulkAction(permitted, action as 'delete' | 'archive' | 'restore' | 'approve' | 'reject', req.user!.workspaceId!, getDb(req));
      const skipped = ids.length - permitted.length;
      res.json({
        success: true,
        message: skipped > 0 ? `Bulk ${action} complete — ${skipped} out of scope and skipped` : `Bulk ${action} complete`,
        data: { count, skipped },
      });
    } catch (error) {
      logApiError(req, 'leave-encashment.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const leaveEncashmentController = new LeaveEncashmentController();
export default leaveEncashmentController;
