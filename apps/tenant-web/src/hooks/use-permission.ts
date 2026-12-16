"use client";

import * as React from "react";
import { useAuthStore } from "@/lib/stores/auth-store";
import { moduleInPlan } from "@/lib/orbita/feature-gate";
import {
  resolvePermissions,
  getModuleFields,
  type ActionId,
  type EffectivePermission,
  type Permission,
} from "@/lib/orbita/rbac";

const EMPTY_FEATURES: string[] = [];
const NOT_IN_PLAN: EffectivePermission = resolvePermissions([], "", "view");

/** The company's plan features, as sent with the signed-in user's profile. */
export function usePlanFeatures(): string[] {
  return useAuthStore((s) => s.user?.features ?? EMPTY_FEATURES);
}

/**
 * Check if the logged-in user (their real assigned role + position,
 * resolved server-side into `user.permissionRules`) can perform an action
 * on a module. A module outside the company's plan is never allowed, Super Admins
 * included; tenant-api refuses it too. Returns { allowed, scope, visibleFields, hiddenFields }.
 */
export function usePermission(moduleId: string, action: ActionId): EffectivePermission {
  const isSuperAdmin = useAuthStore((s) => s.user?.isSuperAdmin ?? false);
  const rules = useAuthStore((s) => s.user?.permissionRules) as Permission[] | undefined;

  const features = usePlanFeatures();

  return React.useMemo(() => {
    if (!moduleInPlan(moduleId, features)) return NOT_IN_PLAN;
    if (isSuperAdmin) {
      const allFields = getModuleFields(moduleId);
      return { allowed: true, scope: "all", visibleFields: allFields, hiddenFields: [], fieldMode: "all" };
    }
    return resolvePermissions(rules ?? [], moduleId, action);
  }, [isSuperAdmin, rules, features, moduleId, action]);
}

/**
 * Check multiple permissions at once. Returns a map keyed by `${module}:${action}`.
 */
export function usePermissions(checks: { module: string; action: ActionId }[]): Record<string, EffectivePermission> {
  const isSuperAdmin = useAuthStore((s) => s.user?.isSuperAdmin ?? false);
  const rules = useAuthStore((s) => s.user?.permissionRules) as Permission[] | undefined;

  const features = usePlanFeatures();

  return React.useMemo(() => {
    const map: Record<string, EffectivePermission> = {};
    for (const c of checks) {
      map[`${c.module}:${c.action}`] = !moduleInPlan(c.module, features)
        ? NOT_IN_PLAN
        : isSuperAdmin
        ? { allowed: true, scope: "all", visibleFields: getModuleFields(c.module), hiddenFields: [], fieldMode: "all" }
        : resolvePermissions(rules ?? [], c.module, c.action);
    }
    return map;
  }, [isSuperAdmin, rules, features, checks]);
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

/**
 * Downloads follow the role's Export right. Anyone whose view stops at their own records may
 * always take a copy of them.
 */
export function useCanExport(moduleId: string): boolean {
  const view = usePermission(moduleId, "view");
  const exportRight = useCan(moduleId, "export");
  return exportRight || (view.allowed && view.scope === "own");
}
