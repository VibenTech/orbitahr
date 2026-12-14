import type { Request } from 'express';
import type { Prisma } from '@prisma/tenant-client';
import { hasPermission } from './hasPermission';
import { resolveEmployeeScope } from './employeeScope';

/** Nothing matches: the caller holds no such grant. */
const NONE: Prisma.ProjectWhereInput = { id: '__none__' };

/**
 * The projects the caller's `projects:view` scope covers: those that someone
 * in scope owns, belongs to, or has a task in.
 */
export async function visibleProjects(req: Request): Promise<Prisma.ProjectWhereInput> {
  const scope = await resolveEmployeeScope(req, 'projects', 'view');
  if (!scope) return NONE;
  if (!scope.employeeIds) return {};
  const ids = scope.employeeIds;
  return {
    OR: [
      { ownerEmployeeId: { in: ids } },
      { members: { some: { employeeId: { in: ids } } } },
      { tasks: { some: { deletedAt: null, assigneeIds: { hasSome: ids } } } },
    ],
  };
}

/** As above for `edit` and `delete`; having a task in a project doesn't let you run it. */
export async function manageableProjects(req: Request, action: 'edit' | 'delete'): Promise<Prisma.ProjectWhereInput> {
  if (!req.user!.isSuperAdmin && !hasPermission(req.user!, `projects:${action}`)) return NONE;
  const scope = await resolveEmployeeScope(req, 'projects', action);
  if (!scope) return NONE;
  if (!scope.employeeIds) return {};
  return {
    OR: [
      { ownerEmployeeId: { in: scope.employeeIds } },
      { members: { some: { employeeId: { in: scope.employeeIds } } } },
    ],
  };
}

/** Whether `projects:edit` covers each project, for screens to show or hide their controls. */
export async function editableProjectIds(req: Request, db: Prisma.TransactionClient, ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const rows = await db.project.findMany({ where: { AND: [{ id: { in: ids } }, await manageableProjects(req, 'edit')] }, select: { id: true } });
  return new Set(rows.map((row) => row.id));
}
