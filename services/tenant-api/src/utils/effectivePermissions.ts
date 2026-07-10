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

const CACHE_TTL_MS = 60_000;
/** Hard cap on inheritance depth — guards against parentRoleId cycles. */
const MAX_INHERITANCE_DEPTH = 10;

export interface EffectivePermissions {
  /** Deduped `${module}:${action}` strings, action lowercased ("leave:view"). */
  permissions: string[];
  isSuperAdmin: boolean;
  /** Directly assigned role (workspace-scoped assignment preferred). */
  primaryRole: { id: string; name: string } | null;
}

interface RoleNode {
  id: string;
  name: string;
  isSystem: boolean;
  parentRoleId: string | null;
  permissions: Array<{ module: string; action: string; effect: string }>;
}

const ROLE_SELECT = {
  id: true,
  name: true,
  isSystem: true,
  parentRoleId: true,
  permissions: { select: { module: true, action: true, effect: true } },
} as const;

function permKey(module: string, action: string): string {
  return `${module}:${action.toLowerCase()}`;
}

/** Apply one chain root→leaf: ALLOW adds, DENY removes (child overrides parent). */
function chainPermissions(leaf: RoleNode, byId: Map<string, RoleNode>): Set<string> {
  const chain: RoleNode[] = [];
  const seen = new Set<string>();
  let cursor: RoleNode | undefined = leaf;
  while (cursor && !seen.has(cursor.id) && chain.length < MAX_INHERITANCE_DEPTH) {
    seen.add(cursor.id);
    chain.push(cursor);
    cursor = cursor.parentRoleId ? byId.get(cursor.parentRoleId) : undefined;
  }
  const result = new Set<string>();
  for (const role of chain.reverse()) {
    for (const p of role.permissions) {
      const key = permKey(p.module, p.action);
      if (p.effect === 'DENY') result.delete(key);
      else result.add(key);
    }
  }
  return result;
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

  const permissions = new Set<string>();
  let isSuperAdmin = false;
  for (const a of assignments) {
    for (const key of chainPermissions(a.role, byId)) permissions.add(key);
    if (a.role.isSystem && a.role.name === SUPER_ADMIN_ROLE_NAME) isSuperAdmin = true;
  }

  // Primary role: prefer a workspace-scoped assignment over an org-wide one.
  const primary =
    assignments.find((a) => a.workspaceId === workspaceId) ?? assignments[0] ?? null;

  return {
    permissions: [...permissions].sort(),
    isSuperAdmin,
    primaryRole: primary ? { id: primary.role.id, name: primary.role.name } : null,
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
  const cached = await db.effectivePermissionCache.findFirst({
    where: { userId, workspaceId },
    select: { permissions: true, expiresAt: true },
  });
  if (cached && cached.expiresAt && cached.expiresAt > now) {
    const parsed = cached.permissions as unknown as EffectivePermissions;
    if (parsed && Array.isArray(parsed.permissions)) return parsed;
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
