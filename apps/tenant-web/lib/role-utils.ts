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

// Role permissions compatibility mapping (dual-grant)
export const permissionCompat: Record<string, string[]> = {
  'employees:manage': [
    'employees:view',
    'employees:view_details',
    'employees:create',
    'employees:edit',
    'employees:delete',
    'employees:import',
    'employees:export',
  ],
  'payroll:manage': [
    'payroll:view_own',
    'payroll:view_team',
    'payroll:view_all',
    'payroll:create',
    'payroll:edit',
    'payroll:delete',
    'payroll:generate',
    'payroll:process',
    'payroll:mark_paid',
    'payroll:send_emails',
    'payroll:export',
  ],
  'jobs:manage': [
    'jobs:view',
    'jobs:view_details',
    'jobs:create',
    'jobs:edit',
    'jobs:delete',
    'jobs:publish',
  ],
  'settings:manage': [
    'settings:view',
    'settings:edit',
  ],
  'projects:manage': [
    'projects:view',
    'projects:create',
    'projects:edit',
    'projects:delete',
  ],
  'assets:manage': [
    'assets:view',
    'assets:create',
    'assets:edit',
    'assets:delete',
  ],
  'roles:manage': [
    'roles:view',
    'roles:create',
    'roles:edit',
    'roles:delete',
    'roles:manage',
  ],
};

// Role permissions
export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  ADMIN: [
    'workspace:member',
    'employees:view', 'employees:view_details', 'employees:create', 'employees:edit', 'employees:delete', 'employees:import', 'employees:export',
    'attendance:view_own', 'attendance:view_team', 'attendance:view_all', 'attendance:approve_team', 'attendance:approve_all', 'attendance:create', 'attendance:edit', 'attendance:delete', 'attendance:manage_rules',
    'leave:view_own', 'leave:view_team', 'leave:view_all', 'leave:approve_team', 'leave:approve_all', 'leave:create', 'leave:edit', 'leave:delete', 'leave:manage_types',
    'payroll:view_own', 'payroll:view_team', 'payroll:view_all', 'payroll:create', 'payroll:edit', 'payroll:delete', 'payroll:generate', 'payroll:process', 'payroll:mark_paid', 'payroll:send_emails', 'payroll:export',
    'jobs:view', 'jobs:view_details', 'jobs:create', 'jobs:edit', 'jobs:delete', 'jobs:publish',
    'projects:view', 'projects:create', 'projects:edit', 'projects:delete',
    'assets:view', 'assets:create', 'assets:edit', 'assets:delete',
    'roles:view', 'roles:create', 'roles:edit', 'roles:delete', 'roles:manage',
    'settings:view', 'settings:edit',
    'offboarding:view', 'offboarding:create', 'offboarding:edit', 'offboarding:delete', 'offboarding:process',
    'disciplinary:view', 'disciplinary:create', 'disciplinary:edit', 'disciplinary:delete',
    'expenses:view', 'expenses:create', 'expenses:edit', 'expenses:delete', 'expenses:approve',
    'compliance:view', 'compliance:create', 'compliance:edit', 'compliance:delete',
    'team:view'
  ],
  MANAGER: [
    'workspace:member',
    'attendance:view_own', 'attendance:view_team', 'attendance:approve_team',
    'leave:view_own', 'leave:view_team', 'leave:approve_team',
    'payroll:view_own', 'payroll:view_team',
    'projects:view', 'projects:create', 'projects:edit', 'projects:delete',
    'assets:view',
    'team:view'
  ],
  HR: [
    'workspace:member',
    'employees:view', 'employees:view_details', 'employees:create', 'employees:edit', 'employees:delete', 'employees:import', 'employees:export',
    'attendance:view_own', 'attendance:view_all', 'attendance:approve_all',
    'leave:view_own', 'leave:view_all', 'leave:approve_all',
    'payroll:view_own', 'payroll:view_all', 'payroll:create', 'payroll:edit', 'payroll:delete', 'payroll:generate', 'payroll:process', 'payroll:mark_paid', 'payroll:send_emails', 'payroll:export',
    'jobs:view', 'jobs:view_details', 'jobs:create', 'jobs:edit', 'jobs:delete', 'jobs:publish',
    'projects:view',
    'assets:view', 'assets:create', 'assets:edit', 'assets:delete',
    'team:view'
  ],
  EMPLOYEE: [
    'workspace:member',
    'attendance:view_own',
    'leave:view_own',
    'payroll:view_own',
    'projects:view',
    'assets:view'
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
  if (userPermissions.includes(permission)) return true;
  
  for (const userPerm of userPermissions) {
    const granular = permissionCompat[userPerm];
    if (granular && granular.includes(permission)) {
      return true;
    }
  }
  return false;
}

export interface NavigationItem {
  name: string
  href: string
  permissions: string[]
}

// All navigation items and their required permissions
export const NAVIGATION_ITEMS: NavigationItem[] = [
  { name: "Dashboard", href: "/dashboard", permissions: [] }, // accessible to all authenticated
  { name: "Dev Test", href: "/dev-test", permissions: ["manage_admin_users"] },
  { name: "Jobs API test", href: "/jobs/api-tester", permissions: ["manage_admin_users"] },
  { name: "Employees", href: "/employees", permissions: ["employees:view"] },
  { name: "Team", href: "/team", permissions: ["team:view"] },
  { name: "Attendance", href: "/attendance", permissions: ["attendance:view_own", "attendance:view_team", "attendance:view_all"] },
  { name: "Biometric", href: "/biometric", permissions: ["attendance:view_all"] },
  { name: "Leave Management", href: "/leave", permissions: ["leave:view_own", "leave:view_team", "leave:view_all"] },
  { name: "Overtime Approval", href: "/overtime-approval", permissions: ["leave:approve", "attendance:approve"] },
  { name: "Payroll", href: "/payroll", permissions: ["payroll:view_own", "payroll:view_team", "payroll:view_all"] },
  { name: "My Payroll", href: "/payroll", permissions: ["payroll:view_own"] },
  { name: "Expenses", href: "/expenses", permissions: ["payroll:view_own", "payroll:view_team", "payroll:view_all"] },
  { name: "Leave Encashment", href: "/leave-encashment", permissions: ["leave:view_own", "leave:view_team", "leave:view_all"] },
  { name: "Analytics", href: "/analytics", permissions: ["employees:view"] },
  { name: "Compliance", href: "/compliance", permissions: ["employees:view"] },
  { name: "Succession", href: "/succession", permissions: ["employees:view"] },
  { name: "Workforce Planning", href: "/workforce", permissions: ["employees:view"] },
  { name: "Performance reviews", href: "/performance-reviews", permissions: ["employees:view"] },
  { name: "Org chart", href: "/org-chart", permissions: ["team:view"] },
  { name: "My documents", href: "/documents", permissions: [] },
  { name: "Jobs", href: "/jobs", permissions: ["jobs:view"] },
  { name: "My Interviews", href: "/my-interviews", permissions: ["jobs:view"] },
  { name: "Projects", href: "/projects", permissions: ["projects:view"] },
  { name: "Timesheet", href: "/timesheet", permissions: ["attendance:view_own", "attendance:view_team", "attendance:view_all"] },
  { name: "Schedules", href: "/shifts", permissions: ["attendance:view_own", "attendance:view_team", "attendance:view_all"] },
  { name: "My schedule", href: "/shifts", permissions: ["attendance:view_own"] },
  { name: "Assets", href: "/assets", permissions: ["assets:view"] },
  { name: "Communication", href: "/communication", permissions: ["team:view"] },
  { name: "Announcements", href: "/announcements", permissions: ["team:view"] },
  { name: "Team pulse", href: "/pulse", permissions: ["team:view"] },
  { name: "Recognition", href: "/recognition", permissions: ["team:view"] },
  { name: "Disciplinary", href: "/disciplinary", permissions: ["employees:view"] },
  { name: "Offboarding", href: "/offboarding", permissions: ["employees:view"] },
  { name: "Onboarding", href: "/onboarding", permissions: ["employees:view"] },
  { name: "Benefits", href: "/benefits", permissions: ["employees:view"] },
  { name: "Wellness", href: "/wellness", permissions: ["team:view"] },
  { name: "Notifications", href: "/notifications", permissions: [] },
  { name: "Audit Log", href: "/audit-logs", permissions: ["manage_admin_users"] },
  { name: "Settings", href: "/settings", permissions: ["settings:manage"] }
];

// Single source of truth for pathname → required permissions
export const AUTH_ROUTE_PERMISSIONS: Record<string, string[]> = {
  "/employees": ["employees:view"],
  "/attendance": ["attendance:view_own", "attendance:view_team", "attendance:view_all"],
  "/biometric": ["attendance:view_all"],
  "/leave": ["leave:view_own", "leave:view_team", "leave:view_all"],
  "/payroll": ["payroll:view_own", "payroll:view_team", "payroll:view_all"],
  "/jobs": ["jobs:view"],
  "/assets": ["assets:view"],
  "/projects": ["projects:view"],
  "/overtime-approval": ["leave:approve", "attendance:approve"],
  "/leave-encashment": ["leave:view_own", "leave:view_team", "leave:view_all"],
  "/shifts": ["attendance:view_own", "attendance:view_team", "attendance:view_all"],
  "/settings": ["settings:manage"],
  "/team": ["team:view"],
  "/compliance": ["employees:view"],
  "/succession": ["employees:view"],
  "/workforce": ["employees:view"],
  "/performance-reviews": ["employees:view"],
  "/org-chart": ["team:view"],
  "/disciplinary": ["employees:view"],
  "/offboarding": ["employees:view"],
  "/onboarding": ["employees:view"],
  "/benefits": ["employees:view"],
  "/wellness": ["team:view"],
  "/communication": ["team:view"],
  "/announcements": ["team:view"],
  "/pulse": ["team:view"],
  "/recognition": ["team:view"],
  "/audit-logs": ["manage_admin_users"],
  "/dev-test": ["manage_admin_users"],
  "/jobs/api-tester": ["manage_admin_users"],
  "/expenses": ["payroll:view_own", "payroll:view_team", "payroll:view_all"],
  "/analytics": ["employees:view"],
  "/my-interviews": ["jobs:view"],
};

export function canAccessRoute(
  user: { role: string; permissions?: string[] } | string | null | undefined, 
  route: string
): boolean {
  if (!user) return false;
  
  // Backwards compatibility for string roles passed directly
  let roleStr = "";
  let userPerms: string[] = [];
  
  if (typeof user === "string") {
    roleStr = user;
    roleStr = toUserRole(roleStr);
    userPerms = ROLE_PERMISSIONS[roleStr as UserRole] ?? [];
  } else {
    roleStr = toUserRole(user.role);
    userPerms = user.permissions ?? [];
  }

  if (roleStr === "ADMIN") return true;

  // Check exact route match first
  const allowedPerms = AUTH_ROUTE_PERMISSIONS[route];
  if (allowedPerms) {
    return allowedPerms.some(p => userPerms.includes(p));
  }

  // Check if route starts with any allowed parent route
  for (const [baseRoute, perms] of Object.entries(AUTH_ROUTE_PERMISSIONS)) {
    if (route.startsWith(baseRoute + "/")) {
      return perms.some(p => userPerms.includes(p));
    }
  }

  // For public routes
  const publicRoutes = ["/", "/login", "/signup", "/pricing", "/features", "/about", "/contact"];
  if (publicRoutes.includes(route)) {
    return true;
  }

  // Fallback for general login routes (profile, dashboard, notifications)
  const loginOnlyRoutes = ["/dashboard", "/profile", "/settings", "/notifications", "/documents", "/communication"];
  if (loginOnlyRoutes.some(r => route === r || route.startsWith(r + "/"))) {
    return true;
  }

  return false;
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

// Filter navigation items for a user's permissions, feature flags, and role.
export function getNavigationItemsForRole(
  role: UserRole,
  features: string[] | null,
  userPermissions?: string[],
): Array<{ name: string; href: string }> {
  const perms = userPermissions ?? ROLE_PERMISSIONS[role] ?? [];

  const filtered = NAVIGATION_ITEMS.filter((item) => {
    // 1. Feature flag check
    const required = NAV_FEATURE_REQUIREMENTS[item.name];
    if (required && features && !features.includes(required)) {
      return false;
    }

    // Admin has access to all items
    if (role === "ADMIN") return true;

    // 2. Check permission mapping
    if (item.permissions.length === 0) return true; // accessible to all authenticated users
    return item.permissions.some(p => perms.includes(p));
  });

  // Some items share an href (e.g. "Attendance"/"My Attendance" both point to
  // /attendance) so role-scoped users only ever see one variant. ADMIN bypasses
  // the permission check above and would otherwise match both, producing
  // duplicate hrefs and React key collisions in the sidebar — dedupe, keeping
  // the first (canonical, non-"My ...") entry per href.
  const seenHrefs = new Set<string>();
  return filtered.filter((item) => {
    if (seenHrefs.has(item.href)) return false;
    seenHrefs.add(item.href);
    return true;
  });
}
