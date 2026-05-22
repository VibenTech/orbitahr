import type { Prisma, PrismaClient } from '@prisma/tenant-client';
import { UserRole } from '../types';

/** User IDs a manager may view (direct reports + employees in departments they manage). */
export async function getManagerScopeUserIds(
  db: PrismaClient,
  managerId: string,
): Promise<string[]> {
  const [directReports, departmentMembers] = await Promise.all([
    db.user.findMany({
      where: { managerId, isActive: true },
      select: { id: true },
    }),
    db.user.findMany({
      where: {
        isActive: true,
        department: { managerId },
      },
      select: { id: true },
    }),
  ]);

  const ids = new Set<string>([managerId]);
  for (const u of directReports) ids.add(u.id);
  for (const u of departmentMembers) ids.add(u.id);
  return [...ids];
}

export async function canViewUserAttendance(
  db: PrismaClient,
  viewerId: string,
  viewerRole: UserRole,
  targetUserId: string,
): Promise<boolean> {
  if (viewerId === targetUserId) return true;
  if (viewerRole === UserRole.ADMIN || viewerRole === UserRole.HR) return true;

  if (viewerRole === UserRole.MANAGER) {
    const scope = await getManagerScopeUserIds(db, viewerId);
    return scope.includes(targetUserId);
  }

  return false;
}

export async function canViewAttendanceRecord(
  db: PrismaClient,
  viewerId: string,
  viewerRole: UserRole,
  recordUserId: string,
): Promise<boolean> {
  return canViewUserAttendance(db, viewerId, viewerRole, recordUserId);
}

/** Prisma filter for attendance list queries by viewer role. */
export async function buildAttendanceRecordsScope(
  db: PrismaClient,
  viewerId: string,
  viewerRole: UserRole,
  requestedUserId?: string,
): Promise<{ allowed: true; userFilter?: Prisma.AttendanceWhereInput['userId'] } | { allowed: false }> {
  if (viewerRole === UserRole.EMPLOYEE) {
    if (requestedUserId && requestedUserId !== viewerId) {
      return { allowed: false };
    }
    return { allowed: true, userFilter: viewerId };
  }

  if (viewerRole === UserRole.MANAGER) {
    const scopeIds = await getManagerScopeUserIds(db, viewerId);
    if (scopeIds.length === 0) {
      return { allowed: true, userFilter: { in: [] } };
    }
    if (requestedUserId) {
      if (!scopeIds.includes(requestedUserId)) return { allowed: false };
      return { allowed: true, userFilter: requestedUserId };
    }
    return { allowed: true, userFilter: { in: scopeIds } };
  }

  // ADMIN / HR — optional userId filter
  if (requestedUserId) {
    return { allowed: true, userFilter: requestedUserId };
  }
  return { allowed: true };
}

/** Active-user filter scoped for manager overview stats. */
export async function buildActiveUserScopeForStats(
  db: PrismaClient,
  viewerId: string,
  viewerRole: UserRole,
): Promise<Prisma.UserWhereInput> {
  const base: Prisma.UserWhereInput = { isActive: true };

  if (viewerRole === UserRole.MANAGER) {
    const scopeIds = await getManagerScopeUserIds(db, viewerId);
    return { ...base, id: { in: scopeIds.length > 0 ? scopeIds : ['__none__'] } };
  }

  return base;
}
