// RBAC seed catalog — single source of truth for the default roles and
// permissions provisioned into every new tenant DB.
//
// Mirrors the module/action catalog in apps/new_ui/src/lib/orbita/rbac.ts.
// Consumed by services/provisioning-engine (new tenant provisioning) and
// services/tenant-api src/utils/seed.ts (dev/demo seeding).

export const RBAC_MODULE_IDS = [
  'asset',
  'employee',
  'payroll',
  'leave',
  'expense',
  'attendance',
  'performance',
  'document',
  'compliance',
  'job',
  'dashboard',
  'team',
  'org-chart',
  'onboarding',
  'offboarding',
  'biometric',
  'overtime',
  'schedules',
  'leave-encashment',
  'benefits',
  'wellness',
  'succession',
  'workforce',
  'team-pulse',
  'recognition',
  'disciplinary',
  'interviews',
  'projects',
  'communication',
  'announcements',
  'analytics',
  'notifications',
  'audit-logs',
  'settings',
] as const;

export type RbacModuleId = (typeof RBAC_MODULE_IDS)[number];

export const RBAC_ACTIONS = ['view', 'create', 'edit', 'delete', 'approve', 'export', 'import'] as const;
export type RbacAction = (typeof RBAC_ACTIONS)[number];

export type RbacScope = 'own' | 'team' | 'all';

export interface SeedPermission {
  module: string;
  action: RbacAction;
  scope: RbacScope;
}

export interface SeedRole {
  name: string;
  description: string;
  color: string;
  isSystem: boolean;
  /** Canonical role the UI maps this to (User.role in auth responses). */
  canonicalRole: 'ADMIN' | 'HR' | 'MANAGER' | 'EMPLOYEE';
  permissions: SeedPermission[];
}

/** Role name that is treated as super admin (bypasses permission checks). */
export const SUPER_ADMIN_ROLE_NAME = 'Super Admin';

function perms(
  modules: readonly string[],
  actions: readonly RbacAction[],
  scope: RbacScope,
): SeedPermission[] {
  return modules.flatMap((module) => actions.map((action) => ({ module, action, scope })));
}

// Modules where an employee can create their own records (requests).
// `employee` is intentionally NOT here — employees can view their own record
// but never create employee records.
const SELF_SERVICE_MODULES = ['leave', 'attendance', 'expense', 'document', 'overtime', 'leave-encashment', 'recognition'] as const;
// Modules an employee can only ever read their own record of (payslip,
// benefit enrollment) — enrollment/requests go through their own endpoints,
// not a generic "create" grant.
const READ_ONLY_MODULES = ['employee', 'dashboard', 'announcements', 'notifications', 'payroll', 'benefits'] as const;

/** Default system roles seeded into every tenant. */
export function buildSystemRoles(): SeedRole[] {
  return [
    {
      name: SUPER_ADMIN_ROLE_NAME,
      description: 'Full access to everything',
      color: 'from-rose-500 to-red-600',
      isSystem: true,
      canonicalRole: 'ADMIN',
      permissions: perms(RBAC_MODULE_IDS, RBAC_ACTIONS, 'all'),
    },
    {
      name: 'HR Manager',
      description: 'Manage employees, leave, performance and HR workflows',
      color: 'from-violet-500 to-purple-600',
      isSystem: true,
      canonicalRole: 'HR',
      permissions: perms(RBAC_MODULE_IDS, ['view', 'create', 'edit', 'approve', 'export'], 'all'),
    },
    {
      name: 'People Manager',
      description: 'View & approve for own team',
      color: 'from-emerald-500 to-teal-600',
      isSystem: true,
      canonicalRole: 'MANAGER',
      permissions: [
        ...perms(
          ['employee', 'leave', 'attendance', 'performance', 'expense', 'document', 'team', 'overtime', 'leave-encashment', 'payroll', 'benefits'],
          ['view', 'approve'],
          'team',
        ),
        ...perms(['recognition'], ['view', 'create'], 'all'),
        ...perms(READ_ONLY_MODULES, ['view'], 'own'),
      ],
    },
    {
      name: 'Employee',
      description: 'View own records only — minimal access',
      color: 'from-amber-500 to-orange-600',
      isSystem: true,
      canonicalRole: 'EMPLOYEE',
      permissions: [
        ...perms(SELF_SERVICE_MODULES, ['view', 'create'], 'own'),
        ...perms(READ_ONLY_MODULES, ['view'], 'own'),
      ],
    },
  ];
}
