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

const MAX_INHERITANCE_DEPTH = 10;

interface ScopeRoleNode {
  id: string;
  parentRoleId: string | null;
  permissions: { effect: string; scope: string }[];
}

/** Root→leaf walk of one assignment's inheritance chain: ALLOW sets the
 *  running scope, DENY clears it, a closer-to-leaf row overrides an
 *  inherited one — mirrors effectivePermissions.ts's chainPermissions(). */
function resolveChainScope(leafId: string, byId: Map<string, ScopeRoleNode>): PermissionScope | null {
  const chain: string[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined = leafId;
  while (cursor && !seen.has(cursor) && chain.length < MAX_INHERITANCE_DEPTH) {
    seen.add(cursor);
    chain.push(cursor);
    cursor = byId.get(cursor)?.parentRoleId ?? undefined;
  }
  let scope: PermissionScope | null = null;
  for (const roleId of chain.reverse()) {
    const role = byId.get(roleId);
    if (!role) continue;
    for (const p of role.permissions) {
      scope = p.effect === 'DENY' ? null : fromDbScope(p.scope);
    }
  }
  return scope;
}

/**
 * Widest scope the user holds for `module:action` across all roles assigned
 * to them, either org-wide (workspaceId = null) or in the given workspace —
 * inheritance-chain-aware (parentRoleId) and DENY-aware, same as the
 * module:action gate in effectivePermissions.ts. A Position permission for
 * this exact module:action, if present, overrides the role-derived result
 * outright (same precedence as computeEffectivePermissions / "Preview As").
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
  // RbacModule members with a dash in their id are declared with an @map
  // (org_chart @map("org-chart"), leave_encashment, team_pulse, audit_logs).
  // Prisma expects the CLIENT name (org_chart), not the mapped DB value, so a
  // raw cast of "org-chart" throws PrismaClientValidationError and takes the
  // whole request down with a 500.
  const dbModule = module.replace(/-/g, '_') as RbacModule;
  const dbAction = action.toUpperCase() as PermissionAction;

  const assignments = await db.roleAssignment.findMany({
    where: {
      userId,
      OR: [{ workspaceId: null }, { workspaceId }],
      AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }],
      role: { deletedAt: null },
    },
    select: { roleId: true },
  });

  const byId = new Map<string, ScopeRoleNode>();
  let frontier = [...new Set(assignments.map((a) => a.roleId))];
  for (let depth = 0; frontier.length > 0 && depth < MAX_INHERITANCE_DEPTH; depth++) {
    const roles = await db.role.findMany({
      where: { id: { in: frontier }, deletedAt: null },
      select: {
        id: true,
        parentRoleId: true,
        permissions: { where: { module: dbModule, action: dbAction }, select: { effect: true, scope: true } },
      },
    });
    for (const r of roles) byId.set(r.id, r);
    frontier = roles.map((r) => r.parentRoleId).filter((id): id is string => !!id && !byId.has(id));
  }

  let widest: PermissionScope | null = null;
  for (const { roleId } of assignments) {
    const chainScope = resolveChainScope(roleId, byId);
    if (chainScope && (!widest || SCOPE_RANK[chainScope] > SCOPE_RANK[widest])) widest = chainScope;
  }

  const employee = await db.employee.findFirst({
    where: { userId, workspaceId, deletedAt: null },
    select: { positionId: true },
  });
  if (employee?.positionId) {
    const posRows = await db.positionPermission.findMany({
      where: { positionId: employee.positionId, module: dbModule, action: dbAction },
      select: { effect: true, scope: true },
    });
    if (posRows.length > 0) {
      const posAllow = posRows.find((p) => p.effect === 'ALLOW');
      widest = posAllow ? fromDbScope(posAllow.scope) : null;
    }
  }

  return widest;
}
