import type { Request } from 'express';
import type { EmployeeViewer } from '../services/employeeService';
import { getDb } from './getDb';
import { resolveWidestScope } from './permissionScope';

/** Who is looking at a module's company figures, and how far their role lets them look. */
export async function reportViewer(req: Request, module: string, action: string): Promise<EmployeeViewer> {
  const user = req.user!;
  const scope = user.isSuperAdmin
    ? 'all'
    : (await resolveWidestScope(user.userId, user.workspaceId!, module, action, getDb(req))) ?? 'own';
  return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope };
}

/**
 * Departments whose open roles and applicants a viewer may count. `null` means every department,
 * and roles that belong to none.
 */
export function reportDepartmentIds(viewer: EmployeeViewer): string[] | null {
  if (viewer.scope === 'all') return null;
  return viewer.scope === 'department' && viewer.departmentId ? [viewer.departmentId] : [];
}
