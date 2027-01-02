// Workspace-aware effective-permission resolution for the new RBAC schema.
//
// A user's grants come from RoleAssignment rows that are either org-wide
// (workspaceId = null) or scoped to the active workspace. Each role may
// inherit from a parent chain (Role.parentRoleId); child permissions
// override inherited ones, and effect=DENY removes an inherited ALLOW.
// Across sibling roles the union of each chain's result applies.
//
// Results are materialized in EffectivePermissionCache with a short TTL so
// the per-request middleware pays one indexed read instead of a recursive
// walk. Any role/permission mutation endpoint must call
// invalidateEffectivePermissions() (or simply wait out the TTL).

import crypto from 'crypto';
import type { PrismaClient } from '@prisma/tenant-client';
import { SUPER_ADMIN_ROLE_NAME } from '@orbitahr/shared-types';
import { fromPermissionRow, dbModuleToModuleId, type PermissionInput } from '../services/rbacShared';

const CACHE_TTL_MS = 60_000;
/** Hard cap on inheritance depth — guards against parentRoleId cycles. */
const MAX_INHERITANCE_DEPTH = 10;

export interface EffectivePermissions {
  /** Deduped `${module}:${action}` strings, action lowercased ("leave:view"). */
  permissions: string[];
  isSuperAdmin: boolean;
  /** Directly assigned role (workspace-scoped assignment preferred). */
  primaryRole: { id: string; name: string } | null;
  /**
   * Full module/action/scope/fieldMode rows (role + position, DENY-aware) —
   * feeds the frontend's field-level visibility resolution
   * (`resolvePermissions()` in rbac.ts).
   */
  detailedPermissions: PermissionInput[];
}

interface RolePermissionRow {
  module: string;
  action: string;
  effect: string;
  scope: string;
  fieldMode: string;
  fieldList: unknown;
}

interface RoleNode {
  id: string;
  name: string;
  isSystem: boolean;
  parentRoleId: string | null;
  permissions: RolePermissionRow[];
}

const ROLE_SELECT = {
  id: true,
  name: true,
  isSystem: true,
  parentRoleId: true,
  permissions: { select: { module: true, action: true, effect: true, scope: true, fieldMode: true, fieldList: true } },
} as const;

function permKey(module: string, action: string): string {
  // module comes straight off a Prisma Permission/PositionPermission row, so it's
  // the raw enum identifier (e.g. "leave_encashment") — normalize to the
  // canonical hyphenated module id (e.g. "leave-encashment") that route guards
  // (requirePermission('leave-encashment:view')) actually check against.
  return `${dbModuleToModuleId(module)}:${action.toLowerCase()}`;
}

/** Apply one chain root→leaf: ALLOW adds, DENY removes (child overrides parent). */
function chainPermissions(leaf: RoleNode, byId: Map<string, RoleNode>): Map<string, PermissionInput> {
  const chain: RoleNode[] = [];
  const seen = new Set<string>();
  let cursor: RoleNode | undefined = leaf;
  while (cursor && !seen.has(cursor.id) && chain.length < MAX_INHERITANCE_DEPTH) {
    seen.add(cursor.id);
    chain.push(cursor);
    cursor = cursor.parentRoleId ? byId.get(cursor.parentRoleId) : undefined;
  }
  const result = new Map<string, PermissionInput>();
  for (const role of chain.reverse()) {
    for (const p of role.permissions) {
      const key = permKey(p.module, p.action);
      if (p.effect === 'DENY') result.delete(key);
      else result.set(key, fromPermissionRow(p));
    }
  }
  return result;
}

/** A role's rules with its parents' applied, or [] when the role doesn't exist. */
export async function resolveRolePermissions(roleId: string, db: PrismaClient): Promise<PermissionInput[]> {
  const byId = new Map<string, RoleNode>();
  let next: string | null = roleId;
  while (next && !byId.has(next) && byId.size < MAX_INHERITANCE_DEPTH) {
    const role: RoleNode | null = await db.role.findFirst({ where: { id: next, deletedAt: null }, select: ROLE_SELECT });
    if (!role) break;
    byId.set(role.id, role);
    next = role.parentRoleId;
  }
  const leaf = byId.get(roleId);
  return leaf ? [...chainPermissions(leaf, byId).values()] : [];
}

/** Stack a position's rules on a role's: a position rule replaces the role's, DENY removes it. */
function applyPositionPermissions(target: Map<string, PermissionInput>, rows: RolePermissionRow[]): void {
  for (const p of rows) {
    const key = permKey(p.module, p.action);
    if (p.effect === 'DENY') target.delete(key);
    else target.set(key, fromPermissionRow(p));
  }
}

/** What a role plus a position gives, resolved the way enforcement resolves it. */
export async function resolvePreview(
  roleId: string | undefined,
  positionId: string | undefined,
  db: PrismaClient,
): Promise<PermissionInput[]> {
  const result = new Map<string, PermissionInput>();
  if (roleId) for (const p of await resolveRolePermissions(roleId, db)) result.set(`${p.module}:${p.action}`, p);
  if (positionId) {
    applyPositionPermissions(result, await db.positionPermission.findMany({
      where: { positionId, position: { deletedAt: null } },
      select: ROLE_SELECT.permissions.select,
    }));
  }
  return [...result.values()];
}

async function computeEffectivePermissions(
  userId: string,
  workspaceId: string,
  db: PrismaClient,
): Promise<EffectivePermissions> {
  const now = new Date();
  const assignments = await db.roleAssignment.findMany({
    where: {
      userId,
      OR: [{ workspaceId: null }, { workspaceId }],
      AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }],
      role: { deletedAt: null },
    },
    orderBy: { createdAt: 'asc' },
    select: { roleId: true, workspaceId: true, role: { select: ROLE_SELECT } },
  });

  // Load ancestors iteratively (breadth-first over parentRoleId).
  const byId = new Map<string, RoleNode>(assignments.map((a) => [a.role.id, a.role]));
  let frontier = [...byId.values()]
    .map((r) => r.parentRoleId)
    .filter((id): id is string => id !== null && !byId.has(id));
  for (let depth = 0; frontier.length > 0 && depth < MAX_INHERITANCE_DEPTH; depth++) {
    const parents = await db.role.findMany({
      where: { id: { in: frontier }, deletedAt: null },
      select: ROLE_SELECT,
    });
    for (const p of parents) byId.set(p.id, p);
    frontier = parents
      .map((r) => r.parentRoleId)
      .filter((id): id is string => id !== null && !byId.has(id));
  }

  const detailedByKey = new Map<string, PermissionInput>();
  let isSuperAdmin = false;
  for (const a of assignments) {
    for (const [key, detail] of chainPermissions(a.role, byId)) {
      detailedByKey.set(key, detail);
    }
    if (a.role.isSystem && a.role.name === SUPER_ADMIN_ROLE_NAME) isSuperAdmin = true;
  }

  // Position permissions stack on top of the role's — same precedence the
  // RBAC admin "Preview As" tool uses (resolvePreview). This is
  // what makes the Positions tab in Roles & Permissions actually gate access,
  // not just describe it.
  const employee = await db.employee.findFirst({
    where: { userId, workspaceId, deletedAt: null },
    select: { positionId: true },
  });
  if (employee?.positionId) {
    const positionPerms = await db.positionPermission.findMany({
      // Guard on the position not being soft-deleted — otherwise a deleted
      // position keeps granting its permissions forever (H-8). This makes the
      // read authoritative regardless of cache freshness.
      where: { positionId: employee.positionId, position: { deletedAt: null } },
      select: { module: true, action: true, effect: true, scope: true, fieldMode: true, fieldList: true },
    });
    applyPositionPermissions(detailedByKey, positionPerms);
  }

  // Primary role: prefer a workspace-scoped assignment over an org-wide one.
  const primary =
    assignments.find((a) => a.workspaceId === workspaceId) ?? assignments[0] ?? null;

  return {
    permissions: [...detailedByKey.keys()].sort(),
    isSuperAdmin,
    primaryRole: primary ? { id: primary.role.id, name: primary.role.name } : null,
    detailedPermissions: [...detailedByKey.values()],
  };
}

function hashSource(resolved: EffectivePermissions): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify([resolved.permissions, resolved.isSuperAdmin, resolved.primaryRole]))
    .digest('hex');
}

/**
 * Cached resolution for (user, workspace). TTL-based: stale entries are
 * recomputed in place; explicit invalidation is available for mutation paths.
 */
export async function resolveEffectivePermissions(
  userId: string,
  workspaceId: string,
  db: PrismaClient,
): Promise<EffectivePermissions> {
  const now = new Date();
  // Performance optimization: Use findUnique over findFirst using the unique compound index
  // @@unique([userId, workspaceId]) for direct primary key / unique index lookup.
  const cached = await db.effectivePermissionCache.findUnique({
    where: { userId_workspaceId: { userId, workspaceId } },
    select: { permissions: true, expiresAt: true },
  });
  if (cached && cached.expiresAt && cached.expiresAt > now) {
    const parsed = cached.permissions as unknown as EffectivePermissions;
    // Require detailedPermissions so cache rows written before this field
    // existed are treated as stale and recomputed once (self-healing).
    if (parsed && Array.isArray(parsed.permissions) && Array.isArray(parsed.detailedPermissions)) {
      return parsed;
    }
  }

  const resolved = await computeEffectivePermissions(userId, workspaceId, db);
  const expiresAt = new Date(now.getTime() + CACHE_TTL_MS);
  try {
    await db.effectivePermissionCache.upsert({
      where: { userId_workspaceId: { userId, workspaceId } },
      update: {
        permissions: resolved as unknown as object,
        sourceHash: hashSource(resolved),
        computedAt: now,
        expiresAt,
      },
      create: {
        userId,
        workspaceId,
        permissions: resolved as unknown as object,
        sourceHash: hashSource(resolved),
        expiresAt,
      },
    });
  } catch {
    // Cache write races are harmless — the computed result is still returned.
  }
  return resolved;
}

/** Drop cache rows so the next request recomputes (call after role mutations). */
export async function invalidateEffectivePermissions(
  db: PrismaClient,
  filter: { userId?: string; workspaceId?: string } = {},
): Promise<void> {
  await db.effectivePermissionCache.deleteMany({ where: filter });
}
