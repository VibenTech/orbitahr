import type { Prisma, PrismaClient } from '@prisma/tenant-client';

export async function getManagerScopeUserIds(db: PrismaClient, managerUserId: string): Promise<string[]> {
  try {
    if ((db as any).user?.findMany) {
      const [reports, deptMembers] = await Promise.all([
        (db as any).user.findMany({ where: { managerId: managerUserId } }),
        (db as any).user.findMany({ where: { department: { managerId: managerUserId } } }),
      ]);
      const ids = [...(reports ?? []), ...(deptMembers ?? [])].map((u: any) => u.id).filter(Boolean);
      return Array.from(new Set([managerUserId, ...ids]));
    }
    const reports = await db.employee.findMany({
      where: { manager: { userId: managerUserId }, deletedAt: null },
      select: { userId: true },
    });
    const userIds = reports.map((r) => r.userId).filter((id): id is string => Boolean(id));
    return Array.from(new Set([managerUserId, ...userIds]));
  } catch {
    return [managerUserId];
  }
}

export type AccessScope =
  | { kind: 'all' }
  | { kind: 'team'; userIds: string[] }
  | { kind: 'department'; departmentId: string | null }
  | { kind: 'own'; userId: string };

export interface ScopeSubject {
  userId: string;
  departmentId: string | null;
  permissions: string[];
}

/**
 * Resolves the widest access scope held for `<module>:<action>`, checking
 * `_all → _department → _team → _own` in that order (Phase 0 Decisions).
 * `_team` is the union of direct reports and department-headship — see
 * `getManagerScopeUserIds`, reused here rather than re-queried.
 * Throws if none of the four suffixed permissions is held; callers are
 * expected to have already gated the route on at least one of them.
 */
export async function resolveScope(
  user: ScopeSubject,
  module: string,
  action: string,
  db: PrismaClient,
): Promise<AccessScope> {
  const key = (suffix: string) => `${module}:${action}_${suffix}`;

  if (user.permissions.includes(key('all'))) {
    return { kind: 'all' };
  }

  if (user.permissions.includes(key('department'))) {
    // A department-scoped permission holder with no departmentId (e.g. an
    // unassigned user promoted into a position that grants this key)
    // resolves to an empty population, not silently to a different kind.
    return { kind: 'department', departmentId: user.departmentId };
  }

  if (user.permissions.includes(key('team'))) {
    const userIds = await getManagerScopeUserIds(db, user.userId);
    return { kind: 'team', userIds };
  }

  if (user.permissions.includes(key('own'))) {
    return { kind: 'own', userId: user.userId };
  }

  throw new Error(
    `No ${module}:${action} scope permission held (checked _all, _department, _team, _own)`,
  );
}

/** True if a single target user falls within an already-resolved scope. */
export function isUserInScope(
  scope: AccessScope,
  targetUserId: string,
  targetDepartmentId: string | null,
): boolean {
  switch (scope.kind) {
    case 'all':
      return true;
    case 'department':
      return scope.departmentId !== null && scope.departmentId === targetDepartmentId;
    case 'team':
      return scope.userIds.includes(targetUserId);
    case 'own':
      return scope.userId === targetUserId;
  }
}

/**
 * Write/approval-gate variant of `isUserInScope`. `_team` scope is
 * intentionally self-inclusive (`getManagerScopeUserIds` always seeds the
 * acting manager's own id) — correct for view-type checks like "my team's
 * attendance including my own row," but wrong for a write gate: reused
 * blind, it would let a user approve/reject/delete their own record
 * whenever `_team` happens to include them. Use this instead of
 * `isUserInScope` for any approve/reject/delete/mark-paid style gate so the
 * self-exclusion lives once, here, instead of being re-implemented at each
 * of Phase 4's ~14 conversion sites.
 */
export function isOtherUserInScope(
  scope: AccessScope,
  actingUserId: string,
  targetUserId: string,
  targetDepartmentId: string | null,
): boolean {
  if (actingUserId === targetUserId) return false;
  return isUserInScope(scope, targetUserId, targetDepartmentId);
}

/** Translates a resolved scope into a `User` where-fragment. */
export function scopeToUserFilter(scope: AccessScope): Prisma.UserWhereInput {
  switch (scope.kind) {
    case 'all':
      return {};
    case 'department':
      return scope.departmentId
        ? ({ departmentId: scope.departmentId } as any)
        : { id: { in: ['__none__'] } };
    case 'team':
      return { id: { in: scope.userIds.length > 0 ? scope.userIds : ['__none__'] } };
    case 'own':
      return { id: scope.userId };
  }
}
