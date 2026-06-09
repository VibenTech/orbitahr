// Role utilities for consistent role handling across the frontend

export type UserRole = 'ADMIN' | 'MANAGER' | 'HR' | 'EMPLOYEE';

const USER_ROLES = ['ADMIN', 'MANAGER', 'HR', 'EMPLOYEE'] as const satisfies readonly UserRole[];

export function isUserRole(value: string): value is UserRole {
  return (USER_ROLES as readonly string[]).includes(value)
}

/** Normalize API/user input to the canonical uppercase `UserRole`. */
export function toUserRole(role: string | undefined | null): UserRole {
  const u = (role ?? 'EMPLOYEE').trim().toUpperCase()
  return isUserRole(u) ? u : 'EMPLOYEE'
}

/** Compare user role strings case-insensitively after trimming (canonical uppercase). */
export function userMatchesRoleList(
  userRole: string | undefined | null,
  allowed: readonly string[],
): boolean {
  if (!allowed.length) return true
  const u = toUserRole(userRole)
  return allowed.some((role) => toUserRole(role) === u)
}

// Role display names
export const ROLE_DISPLAY_NAMES: Record<UserRole, string> = {
  ADMIN: 'Admin',
  MANAGER: 'Manager',
  HR: 'HR',
  EMPLOYEE: 'Employee'
}

// Role badge colors
export const ROLE_BADGE_COLORS: Record<UserRole, string> = {
  ADMIN: 'bg-red-100 text-red-800',
  MANAGER: 'bg-blue-100 text-blue-800',
  HR: 'bg-green-100 text-green-800',
  EMPLOYEE: 'bg-gray-100 text-gray-800'
}

// Role permissions
export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  ADMIN: [
    'manage_users',
    'manage_company',
    'view_all_data',
    'manage_payroll',
    'manage_attendance',
    'manage_projects',
    'manage_jobs',
    'view_all_departments'
  ],
  MANAGER: [
    'view_team_data',
    'manage_team_attendance',
    'manage_team_projects',
    'view_team_payroll',
    'manage_department_projects',
    'assign_tasks_to_team'
  ],
  HR: [
    'manage_employees',
    'manage_attendance',
    'manage_payroll',
    'manage_jobs',
    'view_hr_analytics',
    'view_all_projects',
    'generate_project_reports'
  ],
  EMPLOYEE: [
    'view_own_data',
    'manage_own_attendance',
    'view_own_payroll',
    'view_assigned_tasks',
    'update_task_status',
    'comment_on_tasks'
  ]
}

// Helper functions
export function getRoleDisplayName(role: string): string {
  return ROLE_DISPLAY_NAMES[toUserRole(role)]
}

export function getRoleBadgeColor(role: string): string {
  return ROLE_BADGE_COLORS[toUserRole(role)]
}

export function hasPermission(userPermissions: string[], permission: string): boolean {
  return userPermissions.includes(permission)
}

// Filter navigation items for a given role down to those allowed by active feature flags.
// Pass features=null (not yet loaded) to return all role items unfiltered.
export function getNavigationItemsForRole(
  role: UserRole,
  features: string[] | null,
): Array<{ name: string; href: string }> {
  const items = ROLE_NAVIGATION_ITEMS[role] ?? []
  if (features === null) return items
  if (role === "ADMIN") return items
  return items.filter((item) => {
    const required = NAV_FEATURE_REQUIREMENTS[item.name]
    return !required || features.includes(required)
  })
}

/** Single source of truth for pathname → allowed roles (also used by navigation-store `checkRouteAccess`). */
export const AUTH_ROUTE_ROLES: Record<string, UserRole[]> = {
  "/dashboard": ["ADMIN", "MANAGER", "HR", "EMPLOYEE"],
  "/dashboard/admin": ["ADMIN"],
  "/dashboard/manager": ["MANAGER"],
  "/dashboard/hr": ["HR"],
  "/dashboard/employee": ["EMPLOYEE"],
  "/dashboard/employee/my-attendance": ["EMPLOYEE"], // redirects to /attendance
  "/dashboard/employee/profile": ["EMPLOYEE"],
  "/employees": ["ADMIN", "HR"],
  "/attendance": ["ADMIN", "HR", "MANAGER", "EMPLOYEE"],
  "/leave": ["ADMIN", "HR", "MANAGER", "EMPLOYEE"],
  "/payroll": ["ADMIN", "HR", "EMPLOYEE", "MANAGER"],
  "/jobs": ["ADMIN", "HR"],
  "/my-interviews": ["ADMIN", "HR", "MANAGER", "EMPLOYEE"],
  "/jobs/api-tester": ["ADMIN"],
  "/settings": ["ADMIN", "MANAGER", "HR", "EMPLOYEE"],
  "/profile": ["ADMIN", "MANAGER", "HR", "EMPLOYEE"],
  "/team": ["MANAGER", "ADMIN", "HR"],
  "/projects": ["ADMIN", "MANAGER", "EMPLOYEE"],
  "/timesheet": ["ADMIN", "MANAGER", "HR", "EMPLOYEE"],
  "/assets": ["ADMIN", "MANAGER", "HR", "EMPLOYEE"],
  "/communication": ["ADMIN", "MANAGER", "HR", "EMPLOYEE"],
  "/analytics": ["ADMIN", "HR"],
  "/performance-reviews": ["ADMIN", "MANAGER", "HR", "EMPLOYEE"],
  "/pulse": ["ADMIN", "MANAGER", "HR", "EMPLOYEE"],
  "/succession": ["ADMIN", "HR"],
  "/workforce": ["ADMIN", "HR", "MANAGER"],
  "/shifts": ["ADMIN", "MANAGER", "HR", "EMPLOYEE"],
  "/org-chart": ["ADMIN", "MANAGER", "HR"],
  "/documents": ["ADMIN", "MANAGER", "HR", "EMPLOYEE"],
  "/announcements": ["ADMIN", "MANAGER", "HR", "EMPLOYEE"],
  "/notifications": ["ADMIN", "MANAGER", "HR", "EMPLOYEE"],
  "/audit-logs": ["ADMIN", "HR"],
  "/disciplinary": ["ADMIN", "HR"],
  "/compliance": ["ADMIN", "HR", "MANAGER", "EMPLOYEE"],
  "/offboarding": ["ADMIN", "HR", "MANAGER", "EMPLOYEE"],
  "/onboarding": ["ADMIN", "HR", "MANAGER", "EMPLOYEE"],
  "/recognition": ["ADMIN", "HR", "MANAGER", "EMPLOYEE"],
  "/benefits": ["ADMIN", "HR", "MANAGER", "EMPLOYEE"],
  "/wellness": ["ADMIN", "HR", "MANAGER", "EMPLOYEE"],
  "/expenses": ["ADMIN", "MANAGER", "HR", "EMPLOYEE"],
  "/overtime-approval": ["ADMIN", "MANAGER", "HR", "EMPLOYEE"],
  "/leave-encashment": ["ADMIN", "MANAGER", "HR", "EMPLOYEE"],
  "/dev-test": ["ADMIN", "EMPLOYEE"],
}

export function canAccessRoute(userRole: string, route: string): boolean {
  const routePermissions = AUTH_ROUTE_ROLES
  const role = toUserRole(userRole)

  // Check exact route match first
  const allowedRoles = routePermissions[route]
  if (allowedRoles) {
    return allowedRoles.includes(role)
  }

  // Check if route starts with any allowed parent route (for dynamic routes)
  for (const [baseRoute, roles] of Object.entries(routePermissions)) {
    if (route.startsWith(baseRoute + "/")) {
      return roles.includes(role)
    }
  }

  // For public routes that don't require authentication
  const publicRoutes = ["/", "/login", "/signup", "/pricing", "/features", "/about", "/contact"]
  if (publicRoutes.includes(route)) {
    return true
  }

  // All other routes require authentication and proper role
  return false
}

// Maps a nav item name to the feature flag that must be enabled for it to appear.
// Items without an entry here are always visible (no feature gate).
export const NAV_FEATURE_REQUIREMENTS: Record<string, string> = {
  'Attendance': 'attendance',
  'My Attendance': 'attendance',
  'Leave Management': 'leave',
  'Payroll': 'payroll',
  'My Payroll': 'payroll',
  'Jobs': 'recruitment',
  'My Interviews': 'recruitment',
  'Jobs API test': 'job-api-tester',
  'Communication': 'communication',
  'Projects': 'projects',
  'Timesheet': 'timesheet',
  'Dev Test': 'dev-test',
  'Assets': 'assets',
  'Analytics': 'analytics',
  'Performance reviews': 'performance',
}

// Navigation items for each role
export const ROLE_NAVIGATION_ITEMS: Record<UserRole, Array<{
  name: string
  href: string
  icon?: any
}> > = {
  ADMIN: [
    { name: "Dashboard", href: "/dashboard" },
    { name: "Dev Test", href: "/dev-test" },
    { name: "Jobs API test", href: "/jobs/api-tester" },
    { name: "Employees", href: "/employees" },
    { name: "Team", href: "/team" },
    { name: "Attendance", href: "/attendance" },
    { name: "Leave Management", href: "/leave" },
    { name: "Overtime Approval", href: "/overtime-approval" },
    { name: "Payroll", href: "/payroll" },
    { name: "Expenses", href: "/expenses" },
    { name: "Leave Encashment", href: "/leave-encashment" },
    { name: "Analytics", href: "/analytics" },
    { name: "Compliance", href: "/compliance" },
    { name: "Succession", href: "/succession" },
    { name: "Workforce Planning", href: "/workforce" },
    { name: "Performance reviews", href: "/performance-reviews" },
    { name: "Org chart", href: "/org-chart" },
    { name: "My documents", href: "/documents" },
    { name: "Jobs", href: "/jobs" },
    { name: "My Interviews", href: "/my-interviews" },
    { name: "Projects", href: "/projects" },
    { name: "Timesheet", href: "/timesheet" },
    { name: "Schedules", href: "/shifts" },
    { name: "Assets", href: "/assets" },
    { name: "Communication", href: "/communication" },
    { name: "Announcements", href: "/announcements" },
    { name: "Team pulse", href: "/pulse" },
    { name: "Recognition", href: "/recognition" },
    { name: "Disciplinary", href: "/disciplinary" },
    { name: "Offboarding", href: "/offboarding" },
    { name: "Onboarding", href: "/onboarding" },
    { name: "Benefits", href: "/benefits" },
    { name: "Wellness", href: "/wellness" },
    { name: "Notifications", href: "/notifications" },
    { name: "Audit Log", href: "/audit-logs" },
    { name: "Settings", href: "/settings" }
  ],
  MANAGER: [
    { name: "Dashboard", href: "/dashboard" },
    { name: "Team", href: "/team" },
    { name: "Attendance", href: "/attendance" },
    { name: "Leave Management", href: "/leave" },
    { name: "Overtime Approval", href: "/overtime-approval" },
    { name: "My Payroll", href: "/payroll" },
    { name: "Expenses", href: "/expenses" },
    { name: "Compliance", href: "/compliance" },
    { name: "Leave Encashment", href: "/leave-encashment" },
    { name: "My Interviews", href: "/my-interviews" },
    { name: "Performance reviews", href: "/performance-reviews" },
    { name: "Org chart", href: "/org-chart" },
    { name: "Workforce Planning", href: "/workforce" },
    { name: "My documents", href: "/documents" },
    { name: "Projects", href: "/projects" },
    { name: "Timesheet", href: "/timesheet" },
    { name: "My schedule", href: "/shifts" },
    { name: "Assets", href: "/assets" },
    { name: "Communication", href: "/communication" },
    { name: "Announcements", href: "/announcements" },
    { name: "Team pulse", href: "/pulse" },
    { name: "Recognition", href: "/recognition" },
    { name: "Benefits", href: "/benefits" },
    { name: "Wellness", href: "/wellness" },
    { name: "Offboarding", href: "/offboarding" },
    { name: "Onboarding", href: "/onboarding" },
    { name: "Notifications", href: "/notifications" },
    { name: "Profile", href: "/profile" },
    { name: "Settings", href: "/settings" },
  ],
  HR: [
    { name: "Dashboard", href: "/dashboard" },
    { name: "Employees", href: "/employees" },
    { name: "Team", href: "/team" },
    { name: "Attendance", href: "/attendance" },
    { name: "Leave Management", href: "/leave" },
    { name: "Overtime Approval", href: "/overtime-approval" },
    { name: "Payroll", href: "/payroll" },
    { name: "Expenses", href: "/expenses" },
    { name: "Leave Encashment", href: "/leave-encashment" },
    { name: "Analytics", href: "/analytics" },
    { name: "Compliance", href: "/compliance" },
    { name: "Succession", href: "/succession" },
    { name: "Workforce Planning", href: "/workforce" },
    { name: "Performance reviews", href: "/performance-reviews" },
    { name: "Org chart", href: "/org-chart" },
    { name: "My documents", href: "/documents" },
    { name: "Jobs", href: "/jobs" },
    { name: "My Interviews", href: "/my-interviews" },
    { name: "Projects", href: "/projects" },
    { name: "Assets", href: "/assets" },
    { name: "Timesheet", href: "/timesheet" },
    { name: "Schedules", href: "/shifts" },
    { name: "Communication", href: "/communication" },
    { name: "Announcements", href: "/announcements" },
    { name: "Team pulse", href: "/pulse" },
    { name: "Recognition", href: "/recognition" },
    { name: "Disciplinary", href: "/disciplinary" },
    { name: "Offboarding", href: "/offboarding" },
    { name: "Onboarding", href: "/onboarding" },
    { name: "Benefits", href: "/benefits" },
    { name: "Wellness", href: "/wellness" },
    { name: "Notifications", href: "/notifications" },
    { name: "Audit Log", href: "/audit-logs" },
    { name: "Profile", href: "/profile" },
    { name: "Settings", href: "/settings" },
  ],
  EMPLOYEE: [
    { name: "Dashboard", href: "/dashboard" },
    { name: "Dev Test", href: "/dev-test" },
    { name: "My Attendance", href: "/attendance" },
    { name: "Leave Management", href: "/leave" },
    { name: "Overtime Approval", href: "/overtime-approval" },
    { name: "My Payroll", href: "/payroll" },
    { name: "Expenses", href: "/expenses" },
    { name: "Compliance", href: "/compliance" },
    { name: "Leave Encashment", href: "/leave-encashment" },
    { name: "My Interviews", href: "/my-interviews" },
    { name: "Performance reviews", href: "/performance-reviews" },
    { name: "My documents", href: "/documents" },
    { name: "Projects", href: "/projects" },
    { name: "Timesheet", href: "/timesheet" },
    { name: "My schedule", href: "/shifts" },
    { name: "Assets", href: "/assets" },
    { name: "Communication", href: "/communication" },
    { name: "Announcements", href: "/announcements" },
    { name: "Team pulse", href: "/pulse" },
    { name: "Recognition", href: "/recognition" },
    { name: "Benefits", href: "/benefits" },
    { name: "Wellness", href: "/wellness" },
    { name: "Offboarding", href: "/offboarding" },
    { name: "Onboarding", href: "/onboarding" },
    { name: "Notifications", href: "/notifications" },
    { name: "Profile", href: "/profile" },
    { name: "Settings", href: "/settings" }
  ]
}
