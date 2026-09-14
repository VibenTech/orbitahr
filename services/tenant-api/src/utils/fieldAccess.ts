import type { Request } from 'express';
import type { DetailedPermission } from '@orbitahr/shared-types';

/* ────────────────────────────────────────────────────────────────────
   Field-level enforcement — the third RBAC layer (module+action gate,
   row scope, field visibility). Reads req.user.detailedPermissions,
   already resolved (role + position merged, DENY-aware) by
   effectivePermissions.ts and attached by authenticateToken — no extra
   DB round trip.

   'all' mode: no restriction. 'include': only the listed fields are
   visible/writable. 'exclude': every field except the listed ones.
──────────────────────────────────────────────────────────────────── */

export type FieldRule = DetailedPermission['fields'];

const OPEN_RULE: FieldRule = { mode: 'all', list: [] };

/** Resolved field rule for `module:action`. Super admins and users with no
 *  matching grant both get the open rule — an absent grant means some other
 *  gate (requirePermission) already denied the request before this runs. */
export function getFieldRule(req: Request, module: string, action: string): FieldRule {
  if (req.user?.isSuperAdmin) return OPEN_RULE;
  const row = req.user?.detailedPermissions?.find((p) => p.module === module && p.action === action);
  return row?.fields ?? OPEN_RULE;
}

/** Strips a single object down to the fields the rule allows. `alwaysKeep`
 *  covers structural keys (id, timestamps, relation ids the UI needs to
 *  function) that field-level restriction was never meant to hide. */
export function filterFieldsOne<T extends object>(
  obj: T,
  rule: FieldRule,
  alwaysKeep: readonly string[] = ['id'],
): Partial<T> {
  if (rule.mode === 'all') return obj;
  const src = obj as Record<string, unknown>;
  const keep = new Set(alwaysKeep);
  if (rule.mode === 'include') {
    for (let i = 0; i < rule.list.length; i++) keep.add(rule.list[i]!);
    const out: Record<string, unknown> = {};
    const keys = Object.keys(src);
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i]!;
      if (keep.has(key)) out[key] = src[key];
    }
    return out as Partial<T>;
  }
  // exclude mode
  const drop = new Set<string>();
  for (let i = 0; i < rule.list.length; i++) {
    const f = rule.list[i]!;
    if (!keep.has(f)) drop.add(f);
  }
  const out: Record<string, unknown> = { ...src };
  for (const key of drop) delete out[key];
  return out as Partial<T>;
}

/** Same as filterFieldsOne but accepts a single object or an array — the
 *  shape most list/detail controllers already return.
 *
 *  Performance Optimization: Hoists Set creation and rule pre-calculation
 *  outside the array iteration loop so filtering a response array of N items
 *  allocates 1 Set instead of N Sets, avoiding GC overhead during API responses. */
export function filterFields<T extends object>(
  data: T | T[],
  rule: FieldRule,
  alwaysKeep: readonly string[] = ['id'],
): Partial<T> | Partial<T>[] {
  if (rule.mode === 'all') return data;

  if (Array.isArray(data)) {
    if (data.length === 0) return [];

    if (rule.mode === 'include') {
      // Pre-compute the set of allowed keys once for all rows in the array
      const keep = new Set(alwaysKeep);
      for (let i = 0; i < rule.list.length; i++) keep.add(rule.list[i]!);

      const result = new Array(data.length);
      for (let i = 0; i < data.length; i++) {
        const src = data[i] as Record<string, unknown>;
        const out: Record<string, unknown> = {};
        const keys = Object.keys(src);
        for (let j = 0; j < keys.length; j++) {
          const key = keys[j]!;
          if (keep.has(key)) out[key] = src[key];
        }
        result[i] = out;
      }
      return result as Partial<T>[];
    } else {
      // exclude mode — pre-compute dropped keys once for all rows
      const keep = new Set(alwaysKeep);
      const drop = new Set<string>();
      for (let i = 0; i < rule.list.length; i++) {
        const f = rule.list[i]!;
        if (!keep.has(f)) drop.add(f);
      }

      const result = new Array(data.length);
      for (let i = 0; i < data.length; i++) {
        const src = data[i] as Record<string, unknown>;
        const out: Record<string, unknown> = { ...src };
        for (const key of drop) delete out[key];
        result[i] = out;
      }
      return result as Partial<T>[];
    }
  }

  return filterFieldsOne(data, rule, alwaysKeep);
}

/** Whether a single catalog field id is visible under a resolved rule —
 *  for callers that need to gate one scalar (e.g. an aggregate stat) rather
 *  than filter a whole response object. */
export function canSeeField(rule: FieldRule, fieldId: string): boolean {
  if (rule.mode === 'all') return true;
  if (rule.mode === 'include') return rule.list.includes(fieldId);
  return !rule.list.includes(fieldId);
}

/** Expands a rule's catalog field ids (the ids the Role Builder UI's field
 *  picker uses, e.g. "start_date") into the concrete response/body keys a
 *  given module's controller actually reads/writes (e.g. "startDate",
 *  "hireDate") — catalog ids and wire field names diverge per module.
 *  Unmapped ids pass through unchanged. */
export function expandFieldRule(rule: FieldRule, aliasMap: Record<string, readonly string[]>): FieldRule {
  if (rule.mode === 'all') return rule;
  const expanded = new Set<string>();
  for (let i = 0; i < rule.list.length; i++) {
    const id = rule.list[i]!;
    const aliases = aliasMap[id];
    if (aliases) {
      for (let j = 0; j < aliases.length; j++) expanded.add(aliases[j]!);
    } else {
      expanded.add(id);
    }
  }
  return { mode: rule.mode, list: Array.from(expanded) };
}

/** Checks a request body against the field rule for a write action. Returns
 *  the offending keys (empty array = the write is fully allowed). Keys in
 *  `alwaysAllow` (e.g. relation ids the form always submits) never count as
 *  violations even under 'include' mode. */
export function disallowedWriteFields(
  body: Record<string, unknown>,
  rule: FieldRule,
  alwaysAllow: readonly string[] = [],
): string[] {
  if (rule.mode === 'all') return [];
  const allow = new Set(alwaysAllow);
  const bodyKeys = Object.keys(body ?? {});
  if (rule.mode === 'include') {
    const included = new Set(rule.list);
    return bodyKeys.filter((k) => !allow.has(k) && !included.has(k));
  }
  // exclude
  const excluded = new Set(rule.list);
  return bodyKeys.filter((k) => !allow.has(k) && excluded.has(k));
}
