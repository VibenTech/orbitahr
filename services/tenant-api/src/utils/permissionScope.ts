import type { PermissionAction, PrismaClient, RbacModule } from '@prisma/tenant-client';

/** App-level row-visibility scope, ranked narrowest → widest. */
export type PermissionScope = 'own' | 'team' | 'department' | 'all';

const SCOPE_RANK: Record<PermissionScope, number> = { own: 1, team: 2, department: 3, all: 4 };

/** Maps the DB's PermissionScope enum onto the app's row-visibility scope.
 *  WORKSPACE/ORGANIZATION/ALL all collapse to 'all' here because every
 *  query is already isolated to req.user.workspaceId — there is no
 *  broader row set to distinguish between within a single workspace. */
function fromDbScope(scope: string): PermissionScope {
  switch (scope) {
    case 'OWN': return 'own';
    case 'TEAM': return 'team';
    case 'DEPARTMENT': return 'department';
    default: return 'all'; // WORKSPACE | ORGANIZATION | ALL
  }
}

/**
 * Widest scope the user holds for `module:action` across all roles assigned
 * to them, either org-wide (workspaceId = null) or in the given workspace.
 * Returns null when the user has no matching permission at all.
 * Super admins should be short-circuited to 'all' by the caller.
 */
export async function resolveWidestScope(
  userId: string,
  workspaceId: string,
  module: string,
  action: string,
  db: PrismaClient,
): Promise<PermissionScope | null> {
  const now = new Date();
  const rows = await db.permission.findMany({
    where: {
      module: module as RbacModule,
      action: action.toUpperCase() as PermissionAction,
      effect: 'ALLOW',
      role: {
        deletedAt: null,
        assignments: {
          some: {
            userId,
            OR: [{ workspaceId: null }, { workspaceId }],
            AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }],
          },
        },
      },
    },
    select: { scope: true },
  });
  let widest: PermissionScope | null = null;
  for (const r of rows) {
    const scope = fromDbScope(r.scope);
    if (!widest || SCOPE_RANK[scope] > SCOPE_RANK[widest]) widest = scope;
  }
  return widest;
}
