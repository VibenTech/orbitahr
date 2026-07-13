import type { PrismaClient } from '@prisma/tenant-client';
import {
  fallbackFieldMap,
  type FieldPolicyDirection,
  type FieldWireMap,
} from './fieldPolicyMaps';

/* ────────────────────────────────────────────────────────────────────
   Field-policy loader (Phase 7 groundwork → Phase 8 hot path).

   Resolves the field→wire-key map for a module/direction by reading the
   `field_policies` DB table and layering it over the hardcoded fallback
   registry (fieldPolicyMaps.ts):

     • module with NO rows       → hardcoded fallback map (parity, unchanged)
     • row present for a field   → that row's readKeys/writeKeys win for the
                                    requested direction; an empty array for the
                                    direction removes the field from enforcement
     • field with no row         → falls back to the hardcoded entry (if any)

   Phase 8: controllers now read through `loadModulePolicy`, which caches both
   directions per (tenant, module) with a short TTL so field enforcement doesn't
   add a DB round-trip to every request. The admin CRUD path calls
   `invalidateFieldPolicyCache(tenantKey)` after a write so changes take effect
   live. `loadFieldMap` remains the uncached primitive (used by tests and the
   cache itself). The seed (scripts/seedFieldPolicies.ts) keeps the table at
   parity so this returns the same maps the controllers used to hardcode.
──────────────────────────────────────────────────────────────────── */

interface FieldPolicyRow {
  field: string;
  readKeys: unknown;
  writeKeys: unknown;
}

function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === 'string');
  return [];
}

/** Fetch this module's rows; never throw — a failed/missing query must not break
 *  a request, and an empty result correctly yields the hardcoded fallback. */
async function fetchRows(module: string, db: PrismaClient): Promise<FieldPolicyRow[]> {
  try {
    return await (db as any).fieldPolicy.findMany({
      where: { module },
      select: { field: true, readKeys: true, writeKeys: true },
    });
  } catch {
    return [];
  }
}

/** Layer DB rows over the hardcoded fallback for one direction. */
function resolveMap(
  module: string,
  direction: FieldPolicyDirection,
  rows: FieldPolicyRow[],
): FieldWireMap {
  const fallback = fallbackFieldMap(module, direction);
  if (rows.length === 0) return { ...fallback };

  const result: FieldWireMap = { ...fallback };
  for (const row of rows) {
    const keys = toStringArray(direction === 'read' ? row.readKeys : row.writeKeys);
    if (keys.length > 0) {
      result[row.field] = keys;
    } else {
      delete result[row.field];
    }
  }
  return result;
}

/** Uncached primitive: resolve the effective field→wire-key map for
 *  `module`/`direction`. Prefer `loadModulePolicy` in request handlers. */
export async function loadFieldMap(
  module: string,
  direction: FieldPolicyDirection,
  db: PrismaClient,
): Promise<FieldWireMap> {
  const rows = await fetchRows(module, db);
  return resolveMap(module, direction, rows);
}

/* ── Per-(tenant, module) cache ────────────────────────────────────────
   Mirrors the TTL-based approach in utils/effectivePermissions.ts. Both
   read and write maps are resolved from a single findMany and cached under
   `${tenantKey}:${module}`, so a request costs at most one DB query per
   module per TTL window, and none on a cache hit. */

const CACHE_TTL_MS = 60_000;

interface CachedPolicy {
  read: FieldWireMap;
  write: FieldWireMap;
  expiresAt: number;
}

const policyCache = new Map<string, CachedPolicy>();

function cacheKey(tenantKey: string, module: string): string {
  return `${tenantKey}:${module}`;
}

/** Resolve both directions for `module` in the given tenant, cached with a
 *  short TTL. `tenantKey` is the tenant slug (req.tenant.slug) so entries never
 *  bleed across tenant DBs. */
export async function loadModulePolicy(
  tenantKey: string,
  module: string,
  db: PrismaClient,
): Promise<{ read: FieldWireMap; write: FieldWireMap }> {
  const key = cacheKey(tenantKey, module);
  const cached = policyCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return { read: cached.read, write: cached.write };
  }

  const rows = await fetchRows(module, db);
  const read = resolveMap(module, 'read', rows);
  const write = resolveMap(module, 'write', rows);
  policyCache.set(key, { read, write, expiresAt: Date.now() + CACHE_TTL_MS });
  return { read, write };
}

/** Drop cached policies for one tenant (all its modules), or the whole cache
 *  when `tenantKey` is omitted. Called after any field_policies write. */
export function invalidateFieldPolicyCache(tenantKey?: string): void {
  if (!tenantKey) {
    policyCache.clear();
    return;
  }
  const prefix = `${tenantKey}:`;
  for (const key of policyCache.keys()) {
    if (key.startsWith(prefix)) policyCache.delete(key);
  }
}
