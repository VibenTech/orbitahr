"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useIsInitialized, useAuthStore } from "@/lib/stores/auth-store";
import { usePermission } from "@/hooks/use-permission";
import { resolveModuleForPath, resolveNavItemForPath } from "@/lib/orbita/nav-access";
import { MODULE_MAP } from "@/lib/orbita/rbac";
import { NotAuthorized } from "./not-authorized";
import { SessionUnavailable } from "./session-unavailable";
import { SubscriptionBlocked } from "./subscription-blocked";
import { isFeatureEnabled } from "@/lib/orbita/feature-gate";

const EMPTY_FEATURES: string[] = [];

/**
 * Route-level `view` gate for every module page. Runs in the (dashboard)
 * layout, ABOVE the page component — so when access is denied the page never
 * mounts and its data-fetching effects never fire (no flash, no wasted API
 * call). Mirrors the sidebar's module resolution via the shared
 * `resolveModuleForPath`, so a link the sidebar hides is also unreachable by
 * deep link / bookmark.
 *
 * Routes with no nav item (nothing in NAV_GROUPS matches) are not gated
 * modules and pass through. The gate waits for the auth session to initialize
 * before deciding, so an authorized user is never briefly shown "Access
 * denied" while permissions are still loading.
 */
export function RouteGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isInitialized = useIsInitialized();
  // Signed in, but the profile (and so the permissions) failed to load.
  const profileMissing = useAuthStore((s) => s.isAuthenticated && !s.user);
  const module = resolveModuleForPath(pathname);
  const navItem = resolveNavItemForPath(pathname);
  const enabledFeatures = useAuthStore(state => state.user?.features ?? EMPTY_FEATURES);
  const subscriptionBlock = useAuthStore((s) => s.subscriptionBlock);
  // Hooks must run unconditionally; the result is ignored for ungated routes.
  const perm = usePermission(module ?? "dashboard", "view");

  if (subscriptionBlock) return <SubscriptionBlocked block={subscriptionBlock} />;

  // Ungated route (no owning module) — nothing to check.
  if (!module) return <>{children}</>;

  // Wait for the session probe to resolve so we never flash a false denial.
  if (!isInitialized) {
    return (
      <div className="flex h-full min-h-[60vh] w-full items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (profileMissing) return <SessionUnavailable />;

  // Feature-gated module: tenant must have the feature enabled, even if the
  // user has RBAC permission. Core modules (no .feature on the nav item)
  // always pass. Mirrors the sidebar's filterNavGroupsByFeatures so a link
  // the sidebar hides for lacking a feature is also unreachable by deep
  // link / bookmark.
  if (navItem?.feature && !isFeatureEnabled(navItem, enabledFeatures)) {
    return <NotAuthorized moduleLabel={MODULE_MAP[module]?.label} notInPlan />;
  }

  if (!perm.allowed) {
    return <NotAuthorized moduleLabel={MODULE_MAP[module]?.label} />;
  }

  return <>{children}</>;
}
