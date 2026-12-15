import { hasPermission } from '../utils/hasPermission';
import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { attendanceService, attendanceRowsToCsv, type AttendanceViewer } from '../services/attendanceService';
import { auditService } from '../services/auditService';
import { resolveWidestScope } from '../utils/permissionScope';
import { getDb } from '../utils/getDb';
import { isDecidingOwnRequest } from '../utils/ownDecision';
import { getWorkspaceTimezone } from '../utils/workspaceTime';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

/* Read-side field-level policy for the attendance module — maps the Role
   Builder's catalog field ids (rbac.ts) to the wire keys attendanceService
   returns. The catalog marks `overtime` sensitive, so excluding it in a role
   now actually strips the overtime hours from the response. */
const ATTENDANCE_READ_MAP: Record<string, readonly string[]> = {
  check_in: ['checkIn', 'checkInTime'],
  check_out: ['checkOut', 'checkOutTime'],
  hours: ['totalHours', 'regularHours'],
  source: ['source'],
  status: ['status'],
  overtime: ['overtimeHours', 'isOvertime'],
};
// Structural / relational keys the UI needs regardless of field restrictions.
const ATTENDANCE_READ_ALWAYS_KEEP = [
  'id', 'userId', 'employeeId', 'employeeName', 'department', 'date', 'approvalStatus',
  'breakMinutes', 'isLate', 'isEarly', 'isHalfDay', 'isWeekend', 'isHoliday', 'isRemote',
  'lateMinutes', 'earlyMinutes', 'notes', 'createdAt', 'updatedAt', 'deletedAt',
] as const;

async function viewerFor(req: Request, action: string): Promise<AttendanceViewer> {
  const user = req.user!;
  if (user.isSuperAdmin) return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: 'all' };
  const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'attendance', action, getDb(req));
  return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: scope ?? 'own' };
}

function firstString(v: unknown): string | undefined {
  if (typeof v === 'string' && v.trim()) return v;
  if (Array.isArray(v) && typeof v[0] === 'string') return v[0];
  return undefined;
}

function firstNumber(v: unknown): number | undefined {
  const raw = firstString(v);
  if (raw === undefined) return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

/** The service clamps to its own max page size; this just asks for all of it. */
const EXPORT_MAX_ROWS = 500;

/** Write guard: own/team/department-scope holders may only touch attendance within their scope. */
async function assertWriteScope(
  req: Request,
  action: string,
  targetEmployeeId: string | undefined,
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const user = req.user!;
  if (user.isSuperAdmin) return { ok: true };
  const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'attendance', action, getDb(req));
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

export class AttendanceController {
  // GET /api/attendance
  async list(req: Request, res: Response): Promise<void> {
    try {
      const viewer = await viewerFor(req, 'view');
      const { rows, pagination } = await attendanceService.list(
        {
          employeeId: firstString(req.query.employeeId) ?? firstString(req.query.userId),
          status: firstString(req.query.status),
          date: firstString(req.query.date),
          startDate: firstString(req.query.startDate),
          endDate: firstString(req.query.endDate),
          page: firstNumber(req.query.page),
          limit: firstNumber(req.query.limit),
        },
        viewer,
        req.user!.workspaceId!,
        getDb(req),
      );
      const rule = expandFieldRule(getFieldRule(req, 'attendance', 'view'), ATTENDANCE_READ_MAP);
      res.json({ success: true, data: filterFields(rows, rule, ATTENDANCE_READ_ALWAYS_KEEP), pagination });
    } catch (error) {
      logApiError(req, 'attendance.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load attendance')));
    }
  }

  // GET /api/attendance/export — CSV over the same scope/filters as list
  async exportCsv(req: Request, res: Response): Promise<void> {
    try {
      const viewer = await viewerFor(req, 'view');
      // Anyone may take a copy of their own records; a wider file follows the Export right.
      if (viewer.scope !== 'own' && !hasPermission(req.user!, 'attendance:export')) {
        res.status(403).json(errorResponse('Your role cannot export attendance'));
        return;
      }
      // The export is the whole filtered set, not one page — an export that
      // silently stopped at the page boundary would be worse than useless.
      const { rows } = await attendanceService.list(
        {
          employeeId: firstString(req.query.employeeId) ?? firstString(req.query.userId),
          status: firstString(req.query.status),
          date: firstString(req.query.date),
          startDate: firstString(req.query.startDate),
          endDate: firstString(req.query.endDate),
          limit: EXPORT_MAX_ROWS,
        },
        viewer,
        req.user!.workspaceId!,
        getDb(req),
      );
      const csv = attendanceRowsToCsv(rows, await getWorkspaceTimezone(req.user!.workspaceId!, getDb(req)));
      const stamp = new Date().toISOString().slice(0, 10);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="attendance-${stamp}.csv"`);
      res.send(csv);
    } catch (error) {
      logApiError(req, 'attendance.export', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to export attendance')));
    }
  }

  // GET /api/attendance/policy — the workspace clock-in rules
  async getPolicy(req: Request, res: Response): Promise<void> {
    try {
      const row = await attendanceService.getPolicy(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'attendance.policy.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load attendance rules')));
    }
  }

  // PUT /api/attendance/policy — update the workspace clock-in rules
  async updatePolicy(req: Request, res: Response): Promise<void> {
    try {
      const row = await attendanceService.updatePolicy(req.body ?? {}, req.user!.workspaceId!, getDb(req));
      auditService.log(getDb(req), auditService.fromReq(req), 'Update', 'AttendancePolicy', row.id, 'Updated attendance rules').catch(() => null);
      res.json({ success: true, message: 'Attendance rules saved', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to update attendance rules');
    }
  }

  // GET /api/attendance/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const viewer = await viewerFor(req, 'view');
      const row = await attendanceService.getById(req.params.id as string, viewer, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Attendance record not found'));
        return;
      }
      const rule = expandFieldRule(getFieldRule(req, 'attendance', 'view'), ATTENDANCE_READ_MAP);
      res.json({ success: true, data: filterFields(row, rule, ATTENDANCE_READ_ALWAYS_KEEP) });
    } catch (error) {
      logApiError(req, 'attendance.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load attendance record')));
    }
  }

  // POST /api/attendance — manual entry (HR/Admin/Manager)
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const targetEmployeeId = (body.employeeId ?? body.userId) as string | undefined;
      const guard = await assertWriteScope(req, 'create', targetEmployeeId);
      if (!guard.ok) {
        res.status(guard.status).json(errorResponse(guard.message));
        return;
      }
      const row = await attendanceService.create(
        {
          employeeId: targetEmployeeId ?? req.user!.employeeId ?? '',
          date: body.date,
          checkIn: body.checkIn,
          checkOut: body.checkOut,
          status: body.status,
          source: body.source,
          // Validated by the route (breakMinutesRule) but was never forwarded,
          // so manual entries over-counted hours by the whole break.
          breakMinutes: body.breakMinutes === undefined ? undefined : Number(body.breakMinutes),
          isRemote: body.isRemote,
          notes: body.notes,
        },
        req.user!.workspaceId!,
        getDb(req),
        { mayReplaceApproved: (await assertWriteScope(req, 'edit', targetEmployeeId)).ok },
      );
      auditService
        .log(getDb(req), auditService.fromReq(req), 'Create', 'Attendance', row.id, `Logged attendance for ${row.employeeName}`)
        .catch(() => null);
      res.status(201).json({ success: true, message: 'Attendance logged', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to log attendance');
    }
  }

  // PATCH/PUT /api/attendance/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const body = req.body ?? {};
      const isApproval = ['APPROVED', 'REJECTED', 'PENDING'].includes(String(body.status ?? body.approvalStatus ?? '').toUpperCase());

      const existing = await getDb(req).attendance.findFirst({ where: { id, workspaceId: req.user!.workspaceId! }, select: { employeeId: true } });
      if (!existing) {
        res.status(404).json(errorResponse('Attendance record not found'));
        return;
      }
      if (isApproval && isDecidingOwnRequest(req.user!, existing.employeeId)) {
        res.status(403).json(errorResponse('You cannot approve or reject your own attendance'));
        return;
      }
      const guard = await assertWriteScope(req, isApproval ? 'approve' : 'edit', existing.employeeId);
      if (!guard.ok) {
        res.status(guard.status).json(errorResponse(guard.message));
        return;
      }

      // A decision carries only the decision: approve alone is not permission to change the times.
      const patch = isApproval ? { approvalStatus: body.status ?? body.approvalStatus } : body;
      const row = await attendanceService.update(id, patch, req.user!.workspaceId!, getDb(req));
      auditService
        .log(getDb(req), auditService.fromReq(req), 'Update', 'Attendance', id, `Updated attendance for ${row.employeeName}`)
        .catch(() => null);
      res.json({ success: true, message: 'Attendance updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update attendance';
      res.status(message === 'Attendance record not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // DELETE /api/attendance/:id — soft delete
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const existing = await getDb(req).attendance.findFirst({ where: { id, workspaceId: req.user!.workspaceId! }, select: { employeeId: true } });
      if (!existing) {
        res.status(404).json(errorResponse('Attendance record not found'));
        return;
      }
      const guard = await assertWriteScope(req, 'delete', existing.employeeId);
      if (!guard.ok) {
        res.status(guard.status).json(errorResponse(guard.message));
        return;
      }
      await attendanceService.softDelete(id, req.user!.workspaceId!, getDb(req));
      auditService.log(getDb(req), auditService.fromReq(req), 'Delete', 'Attendance', id, 'Deleted attendance record').catch(() => null);
      res.json({ success: true, message: 'Attendance record deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete attendance record';
      res.status(message === 'Attendance record not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/attendance/bulk — { ids, action }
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

      // Archiving/restoring is a lesser act than deleting, matching the
      // single-record path; only a real delete demands attendance:delete.
      const requiredAction = action === 'delete' ? 'delete' : 'edit';
      if (!req.user!.isSuperAdmin && !req.user!.permissions.includes(`attendance:${requiredAction}`)) {
        res.status(403).json(errorResponse('Insufficient permissions'));
        return;
      }

      // Row-level scope: without this a team- or department-scoped manager could
      // pass arbitrary record ids and delete attendance for employees outside
      // their scope. Every target is checked before anything is written.
      const targets = await getDb(req).attendance.findMany({
        where: { id: { in: ids }, workspaceId: req.user!.workspaceId! },
        select: { id: true, employeeId: true },
      });
      const employeeIds = [...new Set(targets.map((t) => t.employeeId))];
      for (const employeeId of employeeIds) {
        const guard = await assertWriteScope(req, requiredAction, employeeId);
        if (!guard.ok) {
          res.status(guard.status).json(errorResponse(guard.message));
          return;
        }
      }

      // Only act on ids that actually resolved inside this workspace.
      const allowedIds = targets.map((t) => t.id);
      if (allowedIds.length === 0) {
        res.json({ success: true, message: `Bulk ${action} complete`, data: { count: 0 } });
        return;
      }

      const count = await attendanceService.bulkAction(allowedIds, action, req.user!.workspaceId!, getDb(req));
      auditService
        .log(getDb(req), auditService.fromReq(req), action === 'restore' ? 'Restore' : 'Delete', 'Attendance', undefined, `Bulk ${action}: ${count} attendance records`)
        .catch(() => null);
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'attendance.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }

  /* ── Self-service ──────────────────────────────────────────────── */

  // POST /api/attendance/check-in
  async checkIn(req: Request, res: Response): Promise<void> {
    try {
      const employeeId = req.user!.employeeId;
      if (!employeeId) {
        res.status(400).json(errorResponse('No employee record linked to this account'));
        return;
      }
      const body = req.body ?? {};
      const row = await attendanceService.checkIn(employeeId, req.user!.workspaceId!, getDb(req), {
        source: body.source,
        isRemote: body.isRemote,
        latitude: body.latitude !== undefined ? Number(body.latitude) : undefined,
        longitude: body.longitude !== undefined ? Number(body.longitude) : undefined,
      });
      res.json({ success: true, message: 'Checked in', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to check in');
    }
  }

  // POST /api/attendance/check-out
  async checkOut(req: Request, res: Response): Promise<void> {
    try {
      const employeeId = req.user!.employeeId;
      if (!employeeId) {
        res.status(400).json(errorResponse('No employee record linked to this account'));
        return;
      }
      const body = req.body ?? {};
      const row = await attendanceService.checkOut(employeeId, req.user!.workspaceId!, getDb(req), {
        latitude: body.latitude !== undefined ? Number(body.latitude) : undefined,
        longitude: body.longitude !== undefined ? Number(body.longitude) : undefined,
      });
      res.json({ success: true, message: 'Checked out', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to check out');
    }
  }

  // POST /api/attendance/break/start
  async startBreak(req: Request, res: Response): Promise<void> {
    try {
      const employeeId = req.user!.employeeId;
      if (!employeeId) {
        res.status(400).json(errorResponse('No employee record linked to this account'));
        return;
      }
      const row = await attendanceService.startBreak(employeeId, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Break started', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to start break');
    }
  }

  // POST /api/attendance/break/end
  async endBreak(req: Request, res: Response): Promise<void> {
    try {
      const employeeId = req.user!.employeeId;
      if (!employeeId) {
        res.status(400).json(errorResponse('No employee record linked to this account'));
        return;
      }
      const row = await attendanceService.endBreak(employeeId, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Break ended', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to end break');
    }
  }

  // GET /api/attendance/today
  async getToday(req: Request, res: Response): Promise<void> {
    try {
      const employeeId = req.user!.employeeId;
      const row = employeeId ? await attendanceService.getToday(employeeId, req.user!.workspaceId!, getDb(req)) : null;
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'attendance.today', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load today’s attendance')));
    }
  }
}

const attendanceController = new AttendanceController();
export default attendanceController;
