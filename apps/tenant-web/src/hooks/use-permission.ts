"use client";

import { useRbac, getEffectivePermissions } from "@/lib/orbita/rbac-store";
import { resolvePermissions, type ActionId, type EffectivePermission } from "@/lib/orbita/rbac";
import * as React from "react";

/**
 * Check if the current user (role + position) can perform an action on a module.
 * Returns { allowed, scope, visibleFields, hiddenFields }.
 */
export function usePermission(
  moduleId: string,
  action: ActionId,
): EffectivePermission {
  const { currentRoleId, currentPositionId, roles, positions } = useRbac();
  const all = React.useMemo(
    () => getEffectivePermissions(currentRoleId, currentPositionId, roles, positions),
    [currentRoleId, currentPositionId, roles, positions],
  );
  return React.useMemo(
    () => resolvePermissions(all, moduleId, action),
    [all, moduleId, action],
  );
}

/**
 * Check multiple permissions at once. Returns a map keyed by `${module}:${action}`.
 */
export function usePermissions(
  checks: { module: string; action: ActionId }[],
): Record<string, EffectivePermission> {
  const { currentRoleId, currentPositionId, roles, positions } = useRbac();
  const all = React.useMemo(
    () => getEffectivePermissions(currentRoleId, currentPositionId, roles, positions),
    [currentRoleId, currentPositionId, roles, positions],
  );
  return React.useMemo(() => {
    const map: Record<string, EffectivePermission> = {};
    for (const c of checks) {
      map[`${c.module}:${c.action}`] = resolvePermissions(all, c.module, c.action);
    }
    return map;
  }, [all, checks]);
}

/**
 * Convenience: just get the boolean "can" for a single check.
 */
export function useCan(moduleId: string, action: ActionId): boolean {
  return usePermission(moduleId, action).allowed;
}

/**
 * Filter a list of fields to only those visible to the current user for a module.
 */
export function useVisibleFields(moduleId: string, action: ActionId = "view"): string[] {
  return usePermission(moduleId, action).visibleFields;
}
