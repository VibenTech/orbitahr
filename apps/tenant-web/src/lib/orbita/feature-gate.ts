/**
 * Feature gating utilities for tenant modules.
 * Core modules (dashboard, employees, team, org-chart, settings) are always visible.
 * All other modules require a feature flag from tenant.features[].
 */
import type { NavItem } from '@/config/nav-config';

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
