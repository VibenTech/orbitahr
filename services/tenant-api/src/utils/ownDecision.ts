/**
 * Nobody decides their own request: an approver who files one needs another
 * approver. A Super Admin is exempt, so a workspace with a single approver is
 * never stuck. Same rule expenses already follow.
 */
export function isDecidingOwnRequest(
  user: { isSuperAdmin?: boolean; employeeId?: string | null },
  requestEmployeeId: string,
): boolean {
  return !user.isSuperAdmin && !!user.employeeId && user.employeeId === requestEmployeeId;
}

export const OWN_PAY = 'You cannot change your own pay';
