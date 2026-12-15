/* ================================================================== */
/* Nav → RBAC module resolution — the single source of truth used by   */
/* BOTH the sidebar (which nav links to show) and the route guard      */
/* (whether the current page is allowed). Keep the mapping here so the  */
/* two never drift apart.                                               */
/* ================================================================== */

import { ALL_NAV_ITEMS, type NavItem } from "@/config/nav-config";

/**
 * A handful of nav item ids don't match their RBAC module id 1:1
 * (the nav uses plural route-ish names, the RBAC catalog uses the
 * singular model name). Every other nav id equals its module id.
 */
const NAV_ID_TO_MODULE: Record<string, string> = {
  assets: "asset",
  employees: "employee",
  expenses: "expense",
  documents: "document",
  jobs: "job",
  trash: "settings",
  smtp: "settings",
};

/** RBAC module id that owns a given nav item id. */
export function getModuleForNavItem(id: string): string {
  return NAV_ID_TO_MODULE[id] ?? id;
}

/**
 * Resolve the nav item (and thus the RBAC module) that owns an app route,
 * by longest-prefix match of the pathname against the nav item hrefs.
 * Detail/child routes (e.g. `/employees/123`, `/settings/roles`) resolve to
 * their parent module. Returns null for routes with no nav item — those are
 * not gated modules and the guard should let them through.
 */
export function resolveNavItemForPath(pathname: string): NavItem | null {
  if (pathname === "/") {
    return ALL_NAV_ITEMS.find((i) => i.href === "/") ?? null;
  }
  let best: NavItem | null = null;
  for (const item of ALL_NAV_ITEMS) {
    if (item.href === "/") continue; // handled above; "/" prefixes everything
    if (pathname === item.href || pathname.startsWith(item.href + "/")) {
      if (!best || item.href.length > best.href.length) best = item;
    }
  }
  return best;
}

/** RBAC module id that owns an app route, or null if the route isn't gated. */
export function resolveModuleForPath(pathname: string): string | null {
  const item = resolveNavItemForPath(pathname);
  return item ? getModuleForNavItem(item.id) : null;
}
