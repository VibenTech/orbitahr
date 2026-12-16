import { describe, expect, it } from "bun:test";
import { ALL_NAV_ITEMS } from "@/config/nav-config";
import { getModuleForNavItem, resolveModuleForPath } from "@/lib/orbita/nav-access";
import { MODULE_MAP } from "@/lib/orbita/rbac";
import { MODULE_FEATURES, moduleInPlan } from "@/lib/orbita/feature-gate";
import { panelInPlan } from "@/lib/orbita/panel-config";
import { RBAC_MODULE_FEATURES } from "../../../../../packages/shared-types/src/rbacSeed";

describe("Menu items and permissions", () => {
  // A page whose module isn't in the catalog can't be granted, so only Super Admins could open it.
  it("every menu item belongs to a module that can be granted", () => {
    expect(ALL_NAV_ITEMS.filter((i) => !MODULE_MAP[getModuleForNavItem(i.id)]).map((i) => i.id)).toEqual([]);
  });
  it("Trash opens for anyone who can view settings", () => {
    expect(resolveModuleForPath("/trash")).toBe("settings");
  });
});

describe("Plan features", () => {
  it("matches the list tenant-api enforces", () => {
    expect(MODULE_FEATURES).toEqual(RBAC_MODULE_FEATURES as Record<string, string>);
  });
  it("hides a module and its dashboard panels when the plan leaves it out", () => {
    const features = ["attendance", "leave"];
    expect(moduleInPlan("leave", features)).toBe(true);
    expect(moduleInPlan("time-clock", features)).toBe(true);
    expect(moduleInPlan("employee", features)).toBe(true);
    expect(moduleInPlan("payroll", features)).toBe(false);
    expect(panelInPlan("kpi-payroll", features)).toBe(false);
    expect(panelInPlan("kpi-approvals", features)).toBe(true);
    expect(panelInPlan("birthdays", [])).toBe(true);
  });
});
