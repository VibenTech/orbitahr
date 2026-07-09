import type { PrismaClient } from '@prisma/tenant-client';
import type { Request } from 'express';

export type AuditAction =
  | 'Login' | 'Logout' | 'PasswordChange' | 'AdminPasswordReset'
  | 'Create' | 'Update' | 'Delete' | 'Archive' | 'Restore' | 'Export';

export interface AuditContext {
  actorId?: string;
  actorName?: string;
  ipAddress?: string;
  userAgent?: string;
}

function getIp(req: Request): string | undefined {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') return (forwarded.split(',')[0] ?? '').trim();
  return (req.socket as { remoteAddress?: string })?.remoteAddress;
}

// Each tenant DB holds exactly one Organization row; cache its id per client.
const orgIdCache = new WeakMap<PrismaClient, string>();

export async function getOrganizationId(db: PrismaClient): Promise<string> {
  const cached = orgIdCache.get(db);
  if (cached) return cached;
  const org = await db.organization.findFirst({ select: { id: true } });
  if (!org) throw new Error('Tenant database has no Organization row — was it provisioned?');
  orgIdCache.set(db, org.id);
  return org.id;
}

async function log(
  db: PrismaClient,
  ctx: AuditContext,
  action: AuditAction,
  resource: string,
  resourceId?: string,
  summary?: string,
): Promise<void> {
  try {
    const organizationId = await getOrganizationId(db);
    await db.auditLog.create({
      data: {
        organizationId,
        actorId: ctx.actorId ?? null,
        actorName: ctx.actorName ?? 'System',
        action,
        resource,
        resourceId: resourceId ?? null,
        ipAddress: ctx.ipAddress ?? null,
        userAgent: ctx.userAgent ?? null,
        summary: summary ?? `${action} ${resource}`,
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
      actorId: req.user?.userId,
      actorName: req.user?.email,
      ipAddress: getIp(req),
      userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined,
    };
  },
};
