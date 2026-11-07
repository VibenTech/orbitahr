import type { Request } from 'express';
import { isEmployeeInScope, resolveEmployeeScope, type EmployeeScopeContext } from './employeeScope';

/**
 * Row visibility for the performance module. Reviews, objectives and 9-box
 * ratings are among the most sensitive records in the HRMS, but the module
 * returned the whole workspace to anyone holding `performance:view` — and the
 * default Employee role holds it (at `own`). Every read now goes through this.
 */
export interface PerformanceViewer {
  scope: EmployeeScopeContext;
  selfEmployeeId: string | null;
}

export async function performanceViewer(req: Request): Promise<PerformanceViewer | null> {
  const scope = await resolveEmployeeScope(req, 'performance', 'view');
  if (!scope) return null;
  return { scope, selfEmployeeId: req.user!.employeeId ?? null };
}

/** A review is visible when its subject is in scope, or when the viewer is its reviewer. */
export function canSeeReview(v: PerformanceViewer, row: { employeeId: string; reviewerId: string | null }): boolean {
  return isEmployeeInScope(v.scope, row.employeeId) || (!!v.selfEmployeeId && row.reviewerId === v.selfEmployeeId);
}

export function canSeeSubject(v: PerformanceViewer, employeeId: string): boolean {
  return isEmployeeInScope(v.scope, employeeId);
}
