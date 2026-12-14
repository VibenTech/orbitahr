import type { LogSeverity, PrismaClient } from '@prisma/tenant-client';
import type { Request } from 'express';

export type AuditAction =
  | 'Login' | 'Logout' | 'PasswordChange' | 'AdminPasswordReset'
  | 'Create' | 'Update' | 'Delete' | 'Archive' | 'Restore' | 'Export'
  | 'PermissionDenied';

export interface AuditContext {
  actorId?: string;
  actorName?: string;
  workspaceId?: string;
  ipAddress?: string;
  userAgent?: string;
}

function getIp(req: Request): string | undefined {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') return (forwarded.split(',')[0] ?? '').trim();
  return (req.socket as { remoteAddress?: string })?.remoteAddress;
}

async function log(
  db: PrismaClient,
  ctx: AuditContext,
  action: AuditAction,
  resource: string,
  resourceId?: string,
  summary?: string,
  severity: LogSeverity = 'INFO',
): Promise<void> {
  try {
    await db.auditLog.create({
      data: {
        workspaceId: ctx.workspaceId ?? null,
        actorId: ctx.actorId ?? null,
        actorName: ctx.actorName ?? 'System',
        action,
        resource,
        resourceId: resourceId ?? null,
        ipAddress: ctx.ipAddress ?? null,
        userAgent: ctx.userAgent ?? null,
        summary: summary ?? `${action} ${resource}`,
        severity,
      },
    });
  } catch (err) {
    // Never let audit failures break the main flow
    console.error('[auditService] Failed to write audit log:', err);
  }
}

/** Requests whose handler writes its own entry; `auditMutations` skips them. */
const recorded = new WeakSet<Request>();

export const auditService = {
  log,
  isRecorded: (req: Request): boolean => recorded.has(req),
  fromReq(req: Request): AuditContext {
    recorded.add(req);
    return {
      actorId: req.user?.userId,
      actorName: req.user?.email,
      workspaceId: req.user?.workspaceId,
      ipAddress: getIp(req),
      userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined,
    };
  },
};
