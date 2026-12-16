import { isDecidingOwnRequest, OWN_PAY } from '../utils/ownDecision';
import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import type { PrismaClient } from '@prisma/tenant-client';
import { employeeService, isWithinEmployeeScope, toDirectoryRow, type EmployeeViewer, type CreateEmployeeInput } from '../services/employeeService';
import { AuthService } from '../services/authService';
import { roleService } from '../services/roleService';
import { auditService } from '../services/auditService';
import { resolveWidestScope } from '../utils/permissionScope';
import { getDb, getTenantSlug } from '../utils/getDb';
import { assertCanGrantPosition, assertCanManageLogin, type GrantActor } from '../utils/grantCeiling';
import { sendSeatLimitError, withinSeats } from '../utils/seatLimit';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';
import { disallowedWriteFields, expandFieldRule, filterFields, filterFieldsOne, getFieldRule, getOwnFieldRule } from '../utils/fieldAccess';
import { loadModulePolicy } from '../utils/fieldPolicyLoader';

const authService = new AuthService();

/* ────────────────────────────────────────────────────────────────────
   Field-level enforcement for the employee module — reference wiring
   for the fieldAccess.ts engine. The field→wire-key maps now come from
   the field_policies table via loadModulePolicy (falling back to
   FIELD_POLICY_REGISTRY in fieldPolicyMaps.ts); catalog ids
   (MODULES["employee"].fields in tenant-web's rbac.ts, what the Role
   Builder's field picker uses) don't line up 1:1 with EmployeeRow's DTO
   keys or the request body's accepted keys, so each direction has its own
   alias map.
──────────────────────────────────────────────────────────────────── */

/** Structural/relational keys not exposed in the field catalog — always
 *  visible/writable regardless of field-level restriction, so restricting
 *  catalog fields can't silently break profile pictures, edit-form
 *  prefills, or other UI chrome the Role Builder has no control over.
 *  Anything a customer might reasonably want to restrict belongs in the
 *  catalog (rbac.ts MODULES + fieldPolicyMaps.ts) instead of here —
 *  emergency contact and bank details were moved out for exactly that reason. */
const EMPLOYEE_READ_ALWAYS_KEEP = [
  'id', 'employeeNumber', 'firstName', 'lastName', 'avatarUrl', 'departmentId', 'positionId', 'managerId',
  'employmentType', 'workingHours', 'endDate', 'bio', 'linkedinUrl', 'githubUrl', 'websiteUrl',
  'currencyId', 'biometricId',
  'userId', 'membershipId', 'roleId', 'createdAt', 'updatedAt', 'deletedAt',
];
/** `password` is create-only (employeeService.create → resolveOrCreateUser);
 *  update() ignores it, and password changes go through /set-password. */
const EMPLOYEE_WRITE_ALWAYS_ALLOW = [
  'positionId', 'employmentType', 'workingHours', 'endDate', 'avatarUrl', 'bio',
  'linkedinUrl', 'githubUrl', 'websiteUrl', 'biometricId', 'createLogin',
  'roleId', 'password', 'expectedUpdatedAt',
];

/** Thrown by employeeService.update() when the caller's `expectedUpdatedAt`
 *  is older than the stored row — a concurrent edit, which is a 409. */
const CONFLICT_MESSAGE = 'This employee was changed by someone else — reload and try again';

/**
 * Assigns a role to the employee's linked login as part of a create/update
 * request — mirrors what Team & Roles' role picker does, but inline in the
 * employee wizard. Requires settings:edit (role assignment is a permissions
 * action, not an employee-record edit) — skipped otherwise so an
 * employee:create/edit-only actor can't grant roles through this side door.
 * Auto-creates a login for the employee if they don't have one yet.
 *
 * Returns 'skipped' when the actor lacks settings:edit so the caller can say so
 * in the response — the rest of the save succeeded, but the role did not stick,
 * and reporting a bare "Updated successfully" would be a lie.
 */
async function applyRoleAssignment(
  req: Request,
  employeeId: string,
  userId: string | null,
  roleIdRaw: unknown,
  db: PrismaClient,
): Promise<'assigned' | 'noop' | { refused: string }> {
  if (typeof roleIdRaw !== 'string' || !roleIdRaw.trim() || roleIdRaw === '__none__') return 'noop';
  const user = req.user!;
  if (!user.isSuperAdmin && !user.permissions.includes('settings:edit')) return { refused: 'requires Settings: edit permission' };
  // Forms send the current role back with every save; that isn't a new grant.
  if (userId && await db.roleAssignment.findFirst({
    where: { userId, roleId: roleIdRaw.trim(), OR: [{ workspaceId: null }, { workspaceId: user.workspaceId! }] },
    select: { id: true },
  })) return 'noop';

  let uid = userId;
  if (!uid) {
    const login = await employeeService.ensureLoginAccount(employeeId, user.workspaceId!, undefined, db);
    uid = login.userId;
  }
  await roleService.assign(
    { userId: uid, roleId: roleIdRaw.trim() },
    { userId: user.userId, workspaceId: user.workspaceId!, ...grantActor(req) },
    db,
  );
  return 'assigned';
}

type RoleOutcome = Awaited<ReturnType<typeof applyRoleAssignment>>;

/** The record is already saved by now, so a refused role is reported, not thrown. */
function roleRefused(req: Request, context: string) {
  return (err: unknown): RoleOutcome => {
    if ((err as { statusCode?: number }).statusCode === undefined) {
      logApiError(req, context, err);
      return { refused: 'something went wrong' };
    }
    return { refused: (err as Error).message };
  };
}

const withRoleNote = (message: string, outcome: RoleOutcome): string =>
  typeof outcome === 'object' ? `${message} — the role was not changed (${outcome.refused})` : message;

function grantActor(req: Request): GrantActor {
  return { isSuperAdmin: !!req.user!.isSuperAdmin, permissions: req.userPermissions ?? [] };
}

/** A position carries permissions and the email is the sign-in address, so changing either is a grant. */
async function assertAccessChangeAllowed(req: Request, employeeId: string): Promise<void> {
  const { positionId, email } = req.body ?? {};
  if (positionId === undefined && email === undefined) return;
  const db = getDb(req);
  const current = await db.employee.findFirst({
    where: { id: employeeId, workspaceId: req.user!.workspaceId! },
    select: { positionId: true, email: true, userId: true },
  });
  if (!current) return; // the update reports it as not found
  if (typeof positionId === 'string' && positionId && positionId !== current.positionId) {
    await assertCanGrantPosition(grantActor(req), positionId, db);
  }
  if (current.userId && typeof email === 'string' && email.trim().toLowerCase() !== current.email.toLowerCase()) {
    await assertCanManageLogin(grantActor(req), current.userId, db);
  }
}

const SCOPE_RANK: Record<string, number> = { own: 1, team: 2, department: 3, all: 4 };

async function viewerFor(req: Request, action: string, modules: string[] = ['employee']): Promise<EmployeeViewer> {
  const user = req.user!;
  if (user.isSuperAdmin) return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: 'all' };
  const db = getDb(req);
  let maxRank = 0;
  let widestScope: 'own' | 'team' | 'department' | 'all' = 'own';
  for (const mod of modules) {
    const s = await resolveWidestScope(user.userId, user.workspaceId!, mod, action, db);
    const rank = s ? (SCOPE_RANK[s] ?? 0) : 0;
    if (rank > maxRank) {
      maxRank = rank;
      widestScope = s as 'own' | 'team' | 'department' | 'all';
    }
  }
  return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: widestScope };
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

/**
 * Write guard: own-scope holders may only touch their own record; team-scope
 * holders their own record + direct reports; department-scope holders their
 * own record + their department; only all-scope may touch anyone.
 * `targetId` is undefined for create/bulk, which therefore require the given
 * minimum scope outright.
 */
async function assertWriteScope(
  req: Request,
  action: string,
  targetId: string | undefined,
  minScopeForNewRecords: 'team' | 'all',
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const user = req.user!;
  if (user.isSuperAdmin) return { ok: true };
  const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'employee', action, getDb(req));
  if (!scope) return { ok: false, status: 403, message: 'Insufficient permissions' };
  if (scope === 'all') return { ok: true };

  if (!targetId) {
    return { ok: false, status: 403, message: `Creating records requires ${minScopeForNewRecords} scope or higher` };
  }

  const target = await getDb(req).employee.findFirst({
    where: { id: targetId, workspaceId: user.workspaceId!, deletedAt: null },
    select: { id: true, managerId: true, departmentId: true },
  });
  if (!target) return { ok: false, status: 404, message: 'Employee not found' };

  if (target.id === user.employeeId) return { ok: true };

  if (scope === 'team' && target.managerId === user.employeeId) return { ok: true };
  if (scope === 'department' && user.departmentId && target.departmentId === user.departmentId) return { ok: true };

  return { ok: false, status: 403, message: `Access denied (${scope}-scoped write attempt outside scope)` };
}

/** Maps a raw request/import body to the CreateEmployeeInput shape.
 *  Every key the Add/Edit Employee wizard submits must be represented here —
 *  a key that isn't read is silently dropped, which is worse than rejecting it. */
function toEmployeeInput(body: Record<string, any>): CreateEmployeeInput {
  const hasSalary = body.salary !== undefined && body.salary !== null && body.salary !== '';
  const hasWorkingHours = body.workingHours !== undefined && body.workingHours !== null && body.workingHours !== '';
  return {
    firstName: body.firstName,
    lastName: body.lastName,
    email: body.email,
    jobTitle: body.jobTitle ?? body.role,
    phone: body.phone,
    departmentId: body.departmentId,
    department: body.department,
    positionId: body.positionId,
    employmentType: body.employmentType,
    jobType: body.jobType,
    status: body.status,
    // Work location for the directory. Spreadsheet imports often carry only
    // city/country columns, so compose one when no explicit location is given.
    location: body.location ?? (body.city && body.country ? `${body.city}, ${body.country}` : undefined),
    city: body.city,
    country: body.country,
    address: body.address,
    bio: body.bio,
    // `manager` on an EmployeeRow is a display name, not an id — never treat it
    // as one. Only an explicit managerId assigns a manager.
    managerId: body.managerId,
    startDate: body.startDate ?? body.hireDate,
    dateOfBirth: body.dateOfBirth ?? body.birthday,
    endDate: body.endDate,
    probationEndDate: body.probationEndDate,
    contractEndDate: body.contractEndDate,
    currencyId: body.currencyId,
    currency: body.currency,
    bankAccountNumber: body.bankAccountNumber,
    bankName: body.bankName,
    bankBranchCode: body.bankBranchCode,
    avatarUrl: body.avatarUrl,
    linkedinUrl: body.linkedinUrl ?? body.linkedin,
    githubUrl: body.githubUrl ?? body.github,
    websiteUrl: body.websiteUrl ?? body.website,
    biometricId: body.biometricId,
    emergencyContactName: body.emergencyContactName,
    emergencyContactPhone: body.emergencyContactPhone,
    emergencyContactRelation: body.emergencyContactRelation,
    password: body.password || undefined,
    // Documented opt-out ("createLogin: false" → no User login) — it was
    // whitelisted for field rules but never forwarded, so every employee got a login.
    createLogin: body.createLogin === false || body.createLogin === 'false' ? false : undefined,
    ...(hasSalary ? { salary: Number(body.salary) } : {}),
    ...(hasWorkingHours ? { workingHours: Number(body.workingHours) } : {}),
  } as CreateEmployeeInput;
}

export class EmployeeController {
  // GET /api/employees
  async list(req: Request, res: Response): Promise<void> {
    try {
      // org-chart:view can list colleagues beyond the viewer's employee:view
      // scope; those rows are cut down to directory fields below.
      const viewer = await viewerFor(req, 'view', ['employee', 'org-chart']);
      const recordViewer = await viewerFor(req, 'view');
      const { rows, pagination } = await employeeService.list(
        {
          search: firstString(req.query.search),
          status: firstString(req.query.status),
          departmentId: firstString(req.query.departmentId),
          department: firstString(req.query.department),
          employmentType: firstString(req.query.employmentType),
          managerId: firstString(req.query.managerId),
          page: firstNumber(req.query.page),
          limit: firstNumber(req.query.limit),
        },
        viewer,
        recordViewer,
        req.user!.workspaceId!,
        getDb(req),
      );
      const { read } = await loadModulePolicy(getTenantSlug(req), 'employee', getDb(req));
      const rule = expandFieldRule(getFieldRule(req, 'employee', 'view'), read);
      const ownRule = expandFieldRule(getOwnFieldRule(req, 'employee', 'view'), read);
      const data = rows.map((row) => {
        const visible = filterFieldsOne(row, row.id === req.user!.employeeId ? ownRule : rule, EMPLOYEE_READ_ALWAYS_KEEP);
        return isWithinEmployeeScope(row, recordViewer) ? visible : toDirectoryRow(visible);
      });
      res.json({ success: true, data, pagination });
    } catch (error) {
      logApiError(req, 'employees.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load employees')));
    }
  }

  // GET /api/employees/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const viewer = await viewerFor(req, 'view');
      const row = await employeeService.getById(req.params.id as string, viewer, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Employee not found'));
        return;
      }
      const { read } = await loadModulePolicy(getTenantSlug(req), 'employee', getDb(req));
      const viewRule = row.id === req.user!.employeeId ? getOwnFieldRule : getFieldRule;
      const rule = expandFieldRule(viewRule(req, 'employee', 'view'), read);
      res.json({ success: true, data: filterFields(row, rule, EMPLOYEE_READ_ALWAYS_KEEP) });
    } catch (error) {
      logApiError(req, 'employees.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load employee')));
    }
  }

  // POST /api/employees
  async create(req: Request, res: Response): Promise<void> {
    try {
      const guard = await assertWriteScope(req, 'create', undefined, 'team');
      if (!guard.ok) {
        res.status(guard.status).json(errorResponse(guard.message));
        return;
      }
      const body = req.body ?? {};
      const { write } = await loadModulePolicy(getTenantSlug(req), 'employee', getDb(req));
      const createRule = expandFieldRule(getFieldRule(req, 'employee', 'create'), write);
      const createViolations = disallowedWriteFields(body, createRule, EMPLOYEE_WRITE_ALWAYS_ALLOW);
      if (createViolations.length > 0) {
        res.status(403).json(errorResponse(`Not permitted to set: ${createViolations.join(', ')}`));
        return;
      }
      if (typeof body.positionId === 'string' && body.positionId) await assertCanGrantPosition(grantActor(req), body.positionId, getDb(req));
      const row = await withinSeats(req, (db) =>
        employeeService.create(toEmployeeInput(body), req.user!.workspaceId!, db));
      let roleOutcome: RoleOutcome = 'noop';
      if (body.roleId) {
        roleOutcome = await applyRoleAssignment(req, row.id, row.userId, body.roleId, getDb(req))
          .catch(roleRefused(req, 'employees.create.assignRole'));
      }
      auditService
        .log(getDb(req), auditService.fromReq(req), 'Create', 'Employee', row.id, `Created employee ${row.name}`)
        .catch(() => null);
      res.status(201).json({
        success: true,
        message: withRoleNote('Employee created', roleOutcome),
        data: row,
      });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create employee');
    }
  }

  // PATCH/PUT /api/employees/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const guard = await assertWriteScope(req, 'edit', id, 'all');
      if (!guard.ok) {
        res.status(guard.status).json(errorResponse(guard.message));
        return;
      }
      const { write } = await loadModulePolicy(getTenantSlug(req), 'employee', getDb(req));
      const editRule = expandFieldRule(getFieldRule(req, 'employee', 'edit'), write);
      const editViolations = disallowedWriteFields(req.body ?? {}, editRule, EMPLOYEE_WRITE_ALWAYS_ALLOW);
      if (editViolations.length > 0) {
        res.status(403).json(errorResponse(`Not permitted to edit: ${editViolations.join(', ')}`));
        return;
      }
      if ((req.body?.salary !== undefined || req.body?.currencyId !== undefined) && isDecidingOwnRequest(req.user!, id)) {
        res.status(403).json(errorResponse(OWN_PAY));
        return;
      }
      await assertAccessChangeAllowed(req, id);
      const save = (db: PrismaClient) => employeeService.update(id, req.body ?? {}, req.user!.workspaceId!, db);
      // Restoring an archived employee or bringing back one who left takes a place in the plan.
      const row = req.body?.deletedAt === null || req.body?.status !== undefined
        ? await withinSeats(req, save)
        : await save(getDb(req));
      let roleOutcome: RoleOutcome = 'noop';
      if (req.body?.roleId) {
        roleOutcome = await applyRoleAssignment(req, id, row.userId, req.body.roleId, getDb(req))
          .catch(roleRefused(req, 'employees.update.assignRole'));
      }
      auditService
        .log(getDb(req), auditService.fromReq(req), 'Update', 'Employee', id, `Updated employee ${row.name}`)
        .catch(() => null);
      res.json({
        success: true,
        message: withRoleNote('Employee updated', roleOutcome),
        data: row,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update employee';
      const status = (error as { statusCode?: number }).statusCode
        ?? (message === 'Employee not found' ? 404 : message === CONFLICT_MESSAGE ? 409 : 400);
      res.status(status).json(errorResponse(message));
    }
  }

  // POST /api/employees/:id/set-password — admin/HR sets or resets the employee's login password
  async setPassword(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const guard = await assertWriteScope(req, 'edit', id, 'all');
      if (!guard.ok) {
        res.status(guard.status).json(errorResponse(guard.message));
        return;
      }
      const employee = await getDb(req).employee.findFirst({
        where: { id, workspaceId: req.user!.workspaceId! },
        select: { userId: true, firstName: true, lastName: true },
      });
      if (!employee) {
        res.status(404).json(errorResponse('Employee not found'));
        return;
      }
      if (!employee.userId) {
        res.status(400).json(errorResponse('This employee has no login account to set a password for'));
        return;
      }
      const newPassword = req.body?.newPassword as string;
      await assertCanManageLogin(grantActor(req), employee.userId, getDb(req));
      await withinSeats(req, (db) =>
        authService.setPasswordForUser(employee.userId!, newPassword, db));
      auditService
        .log(getDb(req), auditService.fromReq(req), 'Update', 'Employee', id, `Set password for ${employee.firstName} ${employee.lastName}`)
        .catch(() => null);
      res.json({ success: true, message: 'Password updated successfully' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to set password';
      res.status((error as { statusCode?: number }).statusCode ?? (message === 'User not found' ? 404 : 400)).json(errorResponse(message));
    }
  }

  // DELETE /api/employees/:id — soft delete
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const guard = await assertWriteScope(req, 'delete', id, 'all');
      if (!guard.ok) {
        res.status(guard.status).json(errorResponse(guard.message));
        return;
      }
      await employeeService.softDelete(id, req.user!.workspaceId!, getDb(req));
      auditService
        .log(getDb(req), auditService.fromReq(req), 'Delete', 'Employee', id, 'Deleted employee')
        .catch(() => null);
      res.json({ success: true, message: 'Employee deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete employee';
      res.status(message === 'Employee not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/employees/:id/duplicate
  async duplicate(req: Request, res: Response): Promise<void> {
    try {
      const guard = await assertWriteScope(req, 'create', undefined, 'team');
      if (!guard.ok) {
        res.status(guard.status).json(errorResponse(guard.message));
        return;
      }
      const row = await withinSeats(req, (db) => employeeService.duplicate(req.params.id as string, req.user!.workspaceId!, db));
      res.status(201).json({ success: true, message: 'Employee duplicated', data: row });
    } catch (error) {
      if (sendSeatLimitError(res, error)) return;
      const message = error instanceof Error ? error.message : 'Failed to duplicate employee';
      res.status(message === 'Employee not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/employees/import — { rows: [...], updateExisting?: boolean }
  async import(req: Request, res: Response): Promise<void> {
    try {
      const guard = await assertWriteScope(req, 'create', undefined, 'all');
      if (!guard.ok) {
        res.status(guard.status).json(errorResponse(guard.message));
        return;
      }
      const rows = req.body?.rows;
      if (!Array.isArray(rows) || rows.length === 0) {
        res.status(400).json(errorResponse('rows must be a non-empty array'));
        return;
      }
      if (rows.length > 2000) {
        res.status(400).json(errorResponse('Too many rows — import at most 2000 at a time'));
        return;
      }
      const inputs = rows.map((r: Record<string, any>) => toEmployeeInput(r ?? {}));
      const report = await employeeService.bulkImport(
        inputs,
        { updateExisting: req.body?.updateExisting === true, maxUsers: req.tenant!.maxUsers },
        req.user!.workspaceId!,
        getDb(req),
      );
      auditService
        .log(getDb(req), auditService.fromReq(req), 'Create', 'Employee', undefined, `Imported employees: ${report.created} created, ${report.updated} updated, ${report.failed} failed`)
        .catch(() => null);
      res.json({ success: true, message: 'Import complete', data: report });
    } catch (error) {
      logApiError(req, 'employees.import', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Import failed')));
    }
  }

  // POST /api/employees/bulk — { ids, action }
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
      // Archiving/restoring is a lesser act than deleting and is gated on `edit`
      // here, matching the single-record row-menu path (row-actions.tsx). Only a
      // real bulk delete demands `employee:delete`.
      const requiredAction = action === 'delete' ? 'delete' : 'edit';
      if (!req.user!.isSuperAdmin && !req.user!.permissions.includes(`employee:${requiredAction}`)) {
        res.status(403).json(errorResponse('Insufficient permissions'));
        return;
      }
      const guard = await assertWriteScope(req, requiredAction, undefined, 'all');
      if (!guard.ok) {
        res.status(guard.status).json(errorResponse(guard.message));
        return;
      }
      const run = (db: PrismaClient) => employeeService.bulkAction(ids, action, req.user!.workspaceId!, db);
      const count = action === 'restore'
        ? await withinSeats(req, run)
        : await run(getDb(req));
      auditService
        .log(getDb(req), auditService.fromReq(req), action === 'restore' ? 'Restore' : 'Delete', 'Employee', undefined, `Bulk ${action}: ${count} employees`)
        .catch(() => null);
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      if (sendSeatLimitError(res, error)) return;
      logApiError(req, 'employees.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const employeeController = new EmployeeController();
export default employeeController;
