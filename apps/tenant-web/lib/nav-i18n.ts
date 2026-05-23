import type { NavSidebarCategoryId } from "@/lib/nav-sidebar-groups"

/** Stable i18n key for sidebar category headers (not nav item labels). */
export function sidebarCategoryI18nKey(categoryId: NavSidebarCategoryId): string {
  return `sidebar.categories.${categoryId.replace(/-/g, "_")}`
}

/** Stable i18n key for a nav item from its display name. */
export function sidebarItemI18nKey(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/\s*&\s*/g, " ")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
  return `sidebar.${slug}`
}
