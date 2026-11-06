// Default dashboard panel sets per canonical role.
//
// The authoritative per-role layout lives in the tenant DB
// (DashboardPanelConfig, served by /api/dashboard/panels). These defaults are
// the fallback when a role has no saved configuration yet.

export type CanonicalRole = "ADMIN" | "HR" | "MANAGER" | "EMPLOYEE" | "GUEST";

// Every role's layout includes the punch clock directly under the greeting. The
// panel itself only renders for users holding time-clock:create with a linked
// employee profile, so admins who don't punch (Super Admin by default) never
// see it — the slot simply collapses.
const ADMIN_PANELS = [
  "greeting",
  "punch-clock",
  "kpi-org-health", "kpi-attendance", "kpi-payroll", "kpi-approvals",
  "kpi-projects", "kpi-performance", "kpi-onboarding", "kpi-compensation",
  "headcount-trend", "attendance-today",
  "department-overview", "birthdays",
  "recent-activity", "announcement",
  "quick-actions",
];

const MANAGER_PANELS = [
  "greeting",
  "punch-clock",
  "kpi-attendance", "kpi-approvals", "my-attendance",
  "kpi-projects", "kpi-performance", "kpi-onboarding", "kpi-compensation",
  "attendance-today", "birthdays",
  "announcement", "quick-actions",
];

// Entirely self-scoped: an employee's dashboard is about their own records, not
// a thinned-out copy of the admin one.
const EMPLOYEE_PANELS = [
  "greeting",
  "punch-clock",
  "my-attendance", "my-requests", "my-leave-balance",
  "my-tasks", "my-performance", "my-onboarding", "my-payslip",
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
