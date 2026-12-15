import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { overtimeService, type OvertimeViewer } from '../services/overtimeService';
import { auditService } from '../services/auditService';
import { resolveWidestScope } from '../utils/permissionScope';
import { isDecidingOwnRequest } from '../utils/ownDecision';
import { hasPermission } from '../utils/hasPermission';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

/* Read-side field-level policy for the overtime module — maps the Role
   Builder's catalog field ids (rbac.ts) to the wire keys overtimeService
   returns. The catalog marks `amount` sensitive, so excluding it in a role
   now actually strips the pay amount from the response. */
const OVERTIME_READ_MAP: Record<string, readonly string[]> = {
  employee: ['employeeName'],
  date: ['date'],
  hours: ['hours'],
  rate: ['rate', 'rateMultiplier'],
  amount: ['amount'],
  reason: ['reason'],
  status: ['status'],
};
// Structural / relational keys the UI needs regardless of field restrictions.
const OVERTIME_READ_ALWAYS_KEEP = [
  'id', 'employeeId', 'employeeName', 'department', 'currencySymbol', 'createdAt', 'updatedAt', 'deletedAt',
] as const;

async function viewerFor(req: Request, action: string): Promise<OvertimeViewer> {
  const user = req.user!;
  if (user.isSuperAdmin) return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: 'all' };
  const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'overtime', action, getDb(req));
  return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: scope ?? 'own' };
}

function firstString(v: unknown): string | undefined {
  if (typeof v === 'string' && v.trim()) return v;
  if (Array.isArray(v) && typeof v[0] === 'string') return v[0];
  return undefined;
}

/** Write guard: own/team/department-scope holders may only touch overtime within their scope. */
async function assertWriteScope(
  req: Request,
  action: string,
  targetEmployeeId: string | undefined,
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const user = req.user!;
  if (user.isSuperAdmin) return { ok: true };
  const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'overtime', action, getDb(req));
  if (!scope) return { ok: false, status: 403, message: 'Insufficient permissions' };
  if (scope === 'all') return { ok: true };
  if (!targetEmployeeId || targetEmployeeId === user.employeeId) return { ok: true };
  if (scope === 'team' || scope === 'department') {
    const target = await getDb(req).employee.findFirst({ where: { id: targetEmployeeId, workspaceId: user.workspaceId! }, select: { managerId: true, departmentId: true } });
    if (scope === 'team' && target?.managerId === user.employeeId) return { ok: true };
    if (scope === 'department' && target?.departmentId && target.departmentId === user.departmentId) return { ok: true };
  }
  return { ok: false, status: 403, message: 'Access denied: employee out of scope' };
}

export class OvertimeController {
  // GET /api/overtime/policy
  async getPolicy(req: Request, res: Response): Promise<void> {
    try {
      const policy = await overtimeService.getPolicy(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data: policy });
    } catch (error) {
      logApiError(req, 'overtime.policy', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load overtime policy')));
    }
  }

  // GET /api/overtime
  async list(req: Request, res: Response): Promise<void> {
    try {
      const viewer = await viewerFor(req, 'view');
      const rows = await overtimeService.list(
        { employeeId: firstString(req.query.employeeId) ?? firstString(req.query.userId), status: firstString(req.query.status) },
        viewer,
        req.user!.workspaceId!,
        getDb(req),
      );
      const rule = expandFieldRule(getFieldRule(req, 'overtime', 'view'), OVERTIME_READ_MAP);
      res.json({ success: true, data: filterFields(rows, rule, OVERTIME_READ_ALWAYS_KEEP) });
    } catch (error) {
      logApiError(req, 'overtime.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load overtime requests')));
    }
  }

  // GET /api/overtime/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const viewer = await viewerFor(req, 'view');
      const row = await overtimeService.getById(req.params.id as string, viewer, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Overtime request not found'));
        return;
      }
      const rule = expandFieldRule(getFieldRule(req, 'overtime', 'view'), OVERTIME_READ_MAP);
      res.json({ success: true, data: filterFields(row, rule, OVERTIME_READ_ALWAYS_KEEP) });
    } catch (error) {
      logApiError(req, 'overtime.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load overtime request')));
    }
  }

  // POST /api/overtime
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const guard = await assertWriteScope(req, 'create', body.employeeId as string | undefined);
      if (!guard.ok) {
        res.status(guard.status).json(errorResponse(guard.message));
        return;
      }
      // Nobody prices their own overtime: the rate follows the date (working day,
      // weekend, holiday). Someone with overtime:edit logging it for another
      // person may still set it by hand.
      const forSelf = !body.employeeId || body.employeeId === req.user!.employeeId;
      const mayPrice = !forSelf && hasPermission(req.user!, 'overtime:edit');
      const row = await overtimeService.create(
        { employeeId: body.employeeId, date: body.date, hours: Number(body.hours), rate: mayPrice ? body.rate : undefined, reason: body.reason },
        req.user!.employeeId ?? '',
        req.user!.workspaceId!,
        getDb(req),
      );
      auditService
        .log(getDb(req), auditService.fromReq(req), 'Create', 'Overtime', row.id, `${row.employeeName} logged ${row.hours}h overtime`)
        .catch(() => null);
      res.status(201).json({ success: true, message: 'Overtime logged', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to log overtime');
    }
  }

  // PATCH/PUT /api/overtime/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const body = req.body ?? {};
      const isApproval = ['APPROVED', 'REJECTED', 'PENDING'].includes(String(body.status ?? '').toUpperCase());

      const existing = await getDb(req).overtime.findFirst({ where: { id, workspaceId: req.user!.workspaceId! }, select: { employeeId: true } });
      if (!existing) {
        res.status(404).json(errorResponse('Overtime request not found'));
        return;
      }
      const guard = await assertWriteScope(req, isApproval ? 'approve' : 'edit', existing.employeeId);
      if (!guard.ok) {
        res.status(guard.status).json(errorResponse(guard.message));
        return;
      }
      if (isApproval && isDecidingOwnRequest(req.user!, existing.employeeId)) {
        res.status(403).json(errorResponse('You cannot approve or reject your own overtime'));
        return;
      }

      // A decision carries only the decision: approve alone is not permission to change the hours.
      const row = await overtimeService.update(id, isApproval ? { status: body.status } : body, req.user!.workspaceId!, getDb(req));
      auditService
        .log(getDb(req), auditService.fromReq(req), 'Update', 'Overtime', id, `${row.employeeName}'s overtime request → ${row.status}`)
        .catch(() => null);
      res.json({ success: true, message: 'Overtime request updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update overtime request';
      res.status(message === 'Overtime request not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // DELETE /api/overtime/:id
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const existing = await getDb(req).overtime.findFirst({ where: { id, workspaceId: req.user!.workspaceId! }, select: { employeeId: true } });
      if (!existing) {
        res.status(404).json(errorResponse('Overtime request not found'));
        return;
      }
      const guard = await assertWriteScope(req, 'delete', existing.employeeId);
      if (!guard.ok) {
        res.status(guard.status).json(errorResponse(guard.message));
        return;
      }
      await overtimeService.softDelete(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Overtime request deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete overtime request';
      res.status(message === 'Overtime request not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/overtime/bulk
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
      const count = await overtimeService.bulkAction(ids, action, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'overtime.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const overtimeController = new OvertimeController();
export default overtimeController;
