import type { PrismaClient } from '@prisma/tenant-client';
import {
  fallbackFieldMap,
  type FieldPolicyDirection,
  type FieldWireMap,
} from './fieldPolicyMaps';

/* ────────────────────────────────────────────────────────────────────
   Field-policy loader (Phase 7, Task 4).

   Resolves the field→wire-key map for a module/direction by reading the
   `field_policies` DB table and layering it over the hardcoded fallback
   registry (fieldPolicyMaps.ts):

     • module with NO rows       → hardcoded fallback map (parity, unchanged)
     • row present for a field   → that row's readKeys/writeKeys win for the
                                    requested direction; an empty array for the
                                    direction removes the field from enforcement
     • field with no row         → falls back to the hardcoded entry (if any)

   Groundwork only: no controller reads through this yet (Phase 8), so there is
   deliberately no cross-request cache here — adding one safely requires a
   per-tenant key, which the caller will supply when the loader moves into the
   hot path. The seed (scripts/seedFieldPolicies.ts) keeps the table at parity
   so this returns the same maps the controllers hardcode today.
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

/** Resolve the effective field→wire-key map for `module`/`direction`. */
export async function loadFieldMap(
  module: string,
  direction: FieldPolicyDirection,
  db: PrismaClient,
): Promise<FieldWireMap> {
  const fallback = fallbackFieldMap(module, direction);

  let rows: FieldPolicyRow[] = [];
  try {
    rows = await (db as any).fieldPolicy.findMany({
      where: { module },
      select: { field: true, readKeys: true, writeKeys: true },
    });
  } catch {
    // Table missing / query failed — never let policy loading break a request;
    // the hardcoded fallback is always a safe answer.
    return { ...fallback };
  }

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
