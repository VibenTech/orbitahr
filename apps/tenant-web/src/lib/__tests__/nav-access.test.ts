import { describe, expect, it } from "bun:test";
import { ALL_NAV_ITEMS } from "@/config/nav-config";
import { getModuleForNavItem, resolveModuleForPath } from "@/lib/orbita/nav-access";
import { MODULE_MAP } from "@/lib/orbita/rbac";

describe("Menu items and permissions", () => {
  // A page whose module isn't in the catalog can't be granted, so only Super Admins could open it.
  it("every menu item belongs to a module that can be granted", () => {
    expect(ALL_NAV_ITEMS.filter((i) => !MODULE_MAP[getModuleForNavItem(i.id)]).map((i) => i.id)).toEqual([]);
  });
  it("Trash opens for anyone who can view settings", () => {
    expect(resolveModuleForPath("/trash")).toBe("settings");
  });
});
