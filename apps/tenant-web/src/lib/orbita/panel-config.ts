// Default dashboard panel sets per canonical role.
//
// The authoritative per-role layout lives in the tenant DB
// (DashboardPanelConfig, served by /api/dashboard/panels). These defaults are
// the fallback when a role has no saved configuration yet.

export type CanonicalRole = "ADMIN" | "HR" | "MANAGER" | "EMPLOYEE" | "GUEST";

const ADMIN_PANELS = [
  "greeting",
  "kpi-org-health", "kpi-attendance", "kpi-payroll", "kpi-approvals",
  "headcount-trend", "attendance-today",
  "department-overview", "birthdays",
  "recent-activity", "announcement",
  "quick-actions",
];

const MANAGER_PANELS = [
  "greeting",
  "kpi-attendance", "kpi-approvals",
  "attendance-today", "birthdays",
  "announcement", "quick-actions",
];

const EMPLOYEE_PANELS = [
  "greeting",
  "kpi-attendance",
  "birthdays", "announcement",
  "quick-actions",
];

export const DEFAULT_PANELS_BY_ROLE: Record<CanonicalRole, string[]> = {
  ADMIN: ADMIN_PANELS,
  HR: ADMIN_PANELS,
  MANAGER: MANAGER_PANELS,
  EMPLOYEE: EMPLOYEE_PANELS,
  GUEST: EMPLOYEE_PANELS,
};

export function defaultPanelsForRole(role: string | undefined | null): string[] {
  const key = (role ?? "EMPLOYEE").toUpperCase() as CanonicalRole;
  return DEFAULT_PANELS_BY_ROLE[key] ?? EMPLOYEE_PANELS;
}

/** Heuristic defaults for a role by its display name (used in the configurator
 *  when a DB role has no saved layout yet). */
export function defaultPanelsForRoleName(roleName: string): string[] {
  const n = roleName.toLowerCase();
  if (n.includes("admin")) return ADMIN_PANELS;
  if (n.includes("hr")) return ADMIN_PANELS;
  if (n.includes("manager") || n.includes("lead")) return MANAGER_PANELS;
  return EMPLOYEE_PANELS;
}
