/**
 * Feature gating utilities for tenant modules.
 * Core modules (dashboard, employees, team, org-chart, settings) are always visible.
 * All other modules require a feature flag from tenant.features[].
 */
import { ALL_NAV_ITEMS, type NavItem } from '@/config/nav-config';
import { getModuleForNavItem } from '@/lib/orbita/nav-access';

/**
 * Check if a navigation item is accessible given the tenant's enabled features.
 * Core modules without a feature are always accessible.
 */
export function isFeatureEnabled(item: NavItem, enabledFeatures: string[]): boolean {
  // Core modules without feature flag are always enabled
  if (!item.feature) return true;
  
  // Check if the required feature is enabled
  return enabledFeatures.includes(item.feature);
}

/**
 * RBAC module id → the plan feature it needs, read from the menu. Must match
 * RBAC_MODULE_FEATURES in packages/shared-types/src/rbacSeed.ts, which tenant-api enforces.
 */
export const MODULE_FEATURES: Record<string, string> = {
  ...Object.fromEntries(
    ALL_NAV_ITEMS.flatMap((item) =>
      // The feature only adds the Notifications page; the bell works on every plan.
      item.feature && item.id !== 'notifications' ? [[getModuleForNavItem(item.id), item.feature]] : [],
    ),
  ),
  // Has no page of its own: the punch card belongs to Attendance.
  'time-clock': 'attendance',
};

/** The company's plan includes the module. Modules with no feature come with every plan. */
export function moduleInPlan(module: string, enabledFeatures: string[]): boolean {
  const feature = MODULE_FEATURES[module];
  return !feature || enabledFeatures.includes(feature);
}

/**
 * Filter navigation items based on enabled features.
 * Returns only items the tenant has access to.
 */
export function filterNavByFeatures(items: NavItem[], enabledFeatures: string[]): NavItem[] {
  return items.filter(item => isFeatureEnabled(item, enabledFeatures));
}

/**
 * Filter navigation groups based on enabled features.
 * Returns groups with their items filtered, excluding empty groups.
 */
export function filterNavGroupsByFeatures(
  groups: Array<{ label: string; items: NavItem[] }>,
  enabledFeatures: string[],
): Array<{ label: string; items: NavItem[] }> {
  return groups
    .map(group => ({
      ...group,
      items: filterNavByFeatures(group.items, enabledFeatures),
    }))
    .filter(group => group.items.length > 0);
}
