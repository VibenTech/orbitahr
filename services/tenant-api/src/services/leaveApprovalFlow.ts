import type { PrismaClient, LeaveStatus } from '@prisma/tenant-client';

export interface LeaveApprovalPolicy {
  requireManagerLeaveApproval: boolean;
  requireHrLeaveApproval: boolean;
  requireAdminLeaveApproval: boolean;
}

// CONVENTION: `db` is the only parameter here but must remain last when any
// additional parameters are added (monorepo rule: db is always the final argument).
export async function fetchLeaveApprovalPolicy(db: PrismaClient): Promise<LeaveApprovalPolicy> {

  const rules = await db.attendanceRules.findFirst({
    select: {
      requireManagerLeaveApproval: true,
      requireHrLeaveApproval: true,
      requireAdminLeaveApproval: true,
    },
  });

  return {
    requireManagerLeaveApproval: rules?.requireManagerLeaveApproval ?? true,
    requireHrLeaveApproval: rules?.requireHrLeaveApproval ?? true,
    requireAdminLeaveApproval: rules?.requireAdminLeaveApproval ?? false,
  };
}

export function getApprovalStages(employeeHasManager: boolean, policy: LeaveApprovalPolicy): string[] {
  const stages: string[] = [];
  if (policy.requireManagerLeaveApproval && employeeHasManager) stages.push('MANAGER');
  if (policy.requireHrLeaveApproval) stages.push('HR');
  if (policy.requireAdminLeaveApproval) stages.push('ADMIN');
  return stages;
}

export function getNextRequiredApproverRole(
  currentStatus: LeaveStatus,
  employeeHasManager: boolean,
  policy: LeaveApprovalPolicy,
): string | null {
  const stages = getApprovalStages(employeeHasManager, policy);
  if (stages.length === 0) return null;

  if (currentStatus === 'PENDING') return stages[0] ?? null;

  if (currentStatus === 'MANAGER_APPROVED') {
    return stages.includes('HR') ? 'HR' : stages.includes('ADMIN') ? 'ADMIN' : null;
  }

  if (currentStatus === 'HR_APPROVED') {
    return stages.includes('ADMIN') ? 'ADMIN' : null;
  }

  return null;
}

export function canApproveAtLevel(
  currentStatus: LeaveStatus,
  approverRole: string,
  employeeHasManager: boolean,
  policy: LeaveApprovalPolicy,
): boolean {
  const stages = getApprovalStages(employeeHasManager, policy);
  if (stages.length === 0) return approverRole === 'ADMIN';
  const nextRole = getNextRequiredApproverRole(currentStatus, employeeHasManager, policy);
  return nextRole === approverRole;
}

export function canRejectAtLevel(
  currentStatus: LeaveStatus,
  rejectorRole: string,
  employeeHasManager: boolean,
  policy: LeaveApprovalPolicy,
): boolean {
  const stages = getApprovalStages(employeeHasManager, policy);
  if (stages.length === 0) return rejectorRole === 'ADMIN';
  const nextRole = getNextRequiredApproverRole(currentStatus, employeeHasManager, policy);
  return nextRole === rejectorRole;
}

export function getNextApprovalStatus(
  currentStatus: LeaveStatus,
  approverRole: string,
  employeeHasManager: boolean,
  policy: LeaveApprovalPolicy,
): LeaveStatus {
  const stages = getApprovalStages(employeeHasManager, policy);
  if (stages.length === 0) return 'APPROVED';

  const roleIndex = stages.indexOf(approverRole);
  if (roleIndex === -1) return currentStatus;

  const isFinalApproval = roleIndex === stages.length - 1;
  if (isFinalApproval) return 'APPROVED';

  if (approverRole === 'MANAGER') return 'MANAGER_APPROVED';
  if (approverRole === 'HR') return 'HR_APPROVED';
  return currentStatus;
}
