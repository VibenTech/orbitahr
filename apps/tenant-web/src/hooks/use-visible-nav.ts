"use client";

import * as React from "react";
import { NAV_GROUPS, type NavItem } from "@/config/nav-config";
import { useAuthStore } from "@/lib/stores/auth-store";
import { filterNavGroupsByFeatures } from "@/lib/orbita/feature-gate";
import { getModuleForNavItem } from "@/lib/orbita/nav-access";
import { useAssets, useOffboardingProcesses, useOnboardingProcesses } from "@/hooks/use-entities";
import { usePermissions } from "@/hooks/use-permission";

const EMPTY_FEATURES: string[] = [];

/**
 * The pages to offer in the sidebar and in search: the workspace has the feature, the role may view
 * the module, and the page has something for this person. Onboarding, Offboarding and Assets are empty
 * for most people whose view stops at their own records, so they appear once there is a record.
 * This only decides what is offered; RouteGuard decides what may be opened.
 */
export function useVisibleNav(): { groups: { label: string; items: NavItem[] }[]; isVisible: (id: string) => boolean } {
  const features = useAuthStore((s) => s.user?.features ?? EMPTY_FEATURES);
  const available = React.useMemo(() => filterNavGroupsByFeatures(NAV_GROUPS, features), [features]);
  const checks = React.useMemo(
    () => available.flatMap((g) => g.items).map((item) => ({ module: getModuleForNavItem(item.id), action: "view" as const })),
    [available],
  );
  const permissions = usePermissions(checks);

  const ownOnly = (module: string) => {
    const view = permissions[`${module}:view`];
    return !!view?.allowed && view.scope === "own";
  };
  const onboarding = useOnboardingProcesses(undefined, { enabled: ownOnly("onboarding") });
  const offboarding = useOffboardingProcesses(undefined, { enabled: ownOnly("offboarding") });
  const assets = useAssets(undefined, { enabled: ownOnly("asset") });

  // Stays hidden while loading, so links don't flash. A failed check leaves the link in place.
  const nothingOwn = (module: string, records: { items: unknown[]; error: Error | null }) =>
    ownOnly(module) && !records.error && records.items.length === 0;
  const empty = [
    nothingOwn("onboarding", onboarding) && "onboarding",
    nothingOwn("offboarding", offboarding) && "offboarding",
    nothingOwn("asset", assets) && "assets",
  ].filter(Boolean).join(",");

  return React.useMemo(() => {
    const hidden = new Set(empty.split(","));
    const groups = available
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => permissions[`${getModuleForNavItem(item.id)}:view`]?.allowed && !hidden.has(item.id)),
      }))
      .filter((group) => group.items.length > 0);
    const ids = new Set(groups.flatMap((g) => g.items.map((i) => i.id)));
    return { groups, isVisible: (id: string) => ids.has(id) };
  }, [available, permissions, empty]);
}
