// Default dashboard panel sets per canonical role.
//
// The authoritative per-role layout lives in the tenant DB
// (DashboardPanelConfig, served by /api/dashboard/panels). These defaults are
// the fallback when a role has no saved configuration yet.

import { moduleInPlan } from "@/lib/orbita/feature-gate";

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

// The modules a panel reports on. A panel is offered while the plan includes at
// least one of them; panels not listed here are about people, which every plan has.
const PANEL_MODULES: Record<string, string[]> = {
  "punch-clock": ["time-clock"],
  "my-attendance": ["attendance"],
  "my-leave-balance": ["leave"],
  "my-requests": ["leave", "expense", "overtime"],
  "my-tasks": ["projects"],
  "my-performance": ["performance"],
  "my-onboarding": ["onboarding"],
  "my-payslip": ["payroll"],
  "kpi-org-health": ["attendance", "team-pulse"],
  "kpi-attendance": ["attendance"],
  "kpi-payroll": ["payroll"],
  "kpi-approvals": ["leave", "expense", "overtime", "leave-encashment"],
  "kpi-projects": ["projects"],
  "kpi-performance": ["performance"],
  "kpi-onboarding": ["onboarding", "offboarding"],
  "kpi-compensation": ["payroll"],
  "recent-activity": ["audit-logs"],
  "attendance-today": ["attendance"],
  announcement: ["announcements"],
};

/** The company's plan includes what the panel shows. */
export function panelInPlan(panelId: string, features: string[]): boolean {
  const modules = PANEL_MODULES[panelId];
  return !modules || modules.some((m) => moduleInPlan(m, features));
}

type Grant = { module: string; action: string; scope: string };

const APPROVAL_MODULES = ["leave", "expense", "overtime", "leave-encashment"];

/** Defaults for a role. One the workspace made itself starts from the employee layout (or the
 *  manager one when its dashboard reaches past its own records) plus the figures it has rights to. */
export function defaultPanelsForRoleName(roleName: string, grants: Grant[] = []): string[] {
  const n = roleName.toLowerCase();
  if (n === "super admin" || n === "hr manager") return ADMIN_PANELS;
  if (n === "people manager") return MANAGER_PANELS;
  const reaches = (module: string, action: string) =>
    grants.some((g) => g.module === module && g.action === action && g.scope.toLowerCase() !== "own");
  const extra = [
    APPROVAL_MODULES.some((m) => reaches(m, "approve")) && "kpi-approvals",
    ["all", "workspace"].includes(grants.find((g) => g.module === "payroll" && g.action === "view")?.scope.toLowerCase() ?? "") && "kpi-payroll",
    reaches("payroll", "view") && "kpi-compensation",
  ].filter((id): id is string => Boolean(id));
  const base = reaches("dashboard", "view") ? MANAGER_PANELS : EMPLOYEE_PANELS;
  const own = base.filter((id) => !extra.includes(id));
  return own.flatMap((id) => (id === "punch-clock" ? [id, ...extra] : [id]));
}
