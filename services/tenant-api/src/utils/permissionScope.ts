import type { PrismaClient } from '@prisma/tenant-client';

export type PermissionScope = 'all' | 'team' | 'own';

const SCOPE_RANK: Record<PermissionScope, number> = { own: 1, team: 2, all: 3 };

/**
 * Widest scope the user holds for `module:action` across all assigned roles.
 * Returns null when the user has no matching permission at all.
 * Super admins should be short-circuited to 'all' by the caller.
 */
export async function resolveWidestScope(
  userId: string,
  module: string,
  action: string,
  db: PrismaClient,
): Promise<PermissionScope | null> {
  const rows = await db.permission.findMany({
    where: {
      module,
      action,
      role: { userAssignments: { some: { userId } } },
    },
    select: { scope: true },
  });
  let widest: PermissionScope | null = null;
  for (const r of rows) {
    const scope = (['all', 'team', 'own'] as const).includes(r.scope as PermissionScope)
      ? (r.scope as PermissionScope)
      : 'own';
    if (!widest || SCOPE_RANK[scope] > SCOPE_RANK[widest]) widest = scope;
  }
  return widest;
}
