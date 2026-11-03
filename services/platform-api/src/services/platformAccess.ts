import type { Prisma, PrismaClient } from '@prisma/master-client';
import { PLATFORM_PERMISSION_KEYS, type PlatformPermission } from './platformPermissions';

export const PLATFORM_OWNER_ROLE_ID = 'platform-owner';
export const PLATFORM_ADMIN_ROLE_ID = 'platform-administrator';

export function normalizePlatformPermissions(value: unknown): PlatformPermission[] | null {
  if (!Array.isArray(value) || value.some((key) => typeof key !== 'string')) return null;
  const allowed = new Set<string>(PLATFORM_PERMISSION_KEYS);
  const keys = [...new Set(value as string[])];
  if (keys.some((key) => !allowed.has(key))) return null;
  return keys as PlatformPermission[];
}

export async function recordPlatformAccessChange(
  prisma: PrismaClient | Prisma.TransactionClient,
  actorAdminId: string,
  target: string,
  action: string,
  details: Record<string, unknown>,
  targetAdminId?: string,
) {
  await prisma.platformAccessEvent.create({
    data: {
      actorAdminId,
      targetAdminId,
      target,
      action,
      details: details as Prisma.InputJsonObject,
    },
  });
}
