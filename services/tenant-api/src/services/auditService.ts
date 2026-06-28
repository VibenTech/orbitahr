import type { PrismaClient } from '@prisma/tenant-client';
import type { Request } from 'express';

export type AuditAction =
  | 'LOGIN' | 'LOGOUT' | 'PASSWORD_RESET_REQUEST' | 'PASSWORD_RESET' | 'ADMIN_PASSWORD_RESET' | 'INVITE_SENT' | 'INVITE_ACCEPTED'
  | 'CREATE' | 'UPDATE' | 'DELETE' | 'DEACTIVATE'
  | 'LEAVE_APPROVE' | 'LEAVE_REJECT' | 'LEAVE_CANCEL'
  | 'PAYROLL_CREATE' | 'PAYROLL_UPDATE' | 'PAYROLL_PROCESS'
  | 'ASSET_ASSIGN' | 'ASSET_UNASSIGN'
  | 'ROLE_CHANGE' | 'PERMISSION_UPDATE'
  | 'BULK_UPDATE' | 'BULK_DELETE'
  | 'APPLICATION_STATUS_CHANGE'
  | 'OFFER_SENT' | 'OFFER_STATUS_CHANGE'
  | 'CANDIDATE_HIRED';

export type AuditEntity =
  | 'User' | 'Employee' | 'Department' | 'Position'
  | 'LeaveRequest' | 'LeaveType'
  | 'Payroll' | 'SalaryAllowance'
  | 'Asset' | 'Task' | 'Project'
  | 'Role' | 'Permission'
  | 'Auth'
  | 'JobApplication' | 'Offer';

export interface AuditContext {
  userId?: string;
  ipAddress?: string;
}

function getIp(req: Request): string | undefined {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') return (forwarded.split(',')[0] ?? '').trim();
  return (req.socket as any)?.remoteAddress as string | undefined;
}

async function log(
  db: PrismaClient,
  ctx: AuditContext,
  action: AuditAction,
  entity: AuditEntity,
  entityId?: string,
  oldValues?: Record<string, unknown> | null,
  newValues?: Record<string, unknown> | null,
): Promise<void> {
  try {
    await (db as any).auditLog.create({
      data: {
        userId: ctx.userId ?? null,
        action,
        entity,
        entityId: entityId ?? null,
        oldValues: oldValues ?? undefined,
        newValues: newValues ?? undefined,
        ipAddress: ctx.ipAddress ?? null,
      },
    });
  } catch (err) {
    // Never let audit failures break the main flow
    console.error('[auditService] Failed to write audit log:', err);
  }
}

export const auditService = {
  log,
  fromReq(req: Request): AuditContext {
    return {
      userId: req.user?.userId,
      ipAddress: getIp(req),
    };
  },
};
