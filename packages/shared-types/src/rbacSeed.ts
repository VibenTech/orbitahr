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
  'workspace',
  'time-clock',
] as const;

export type RbacModuleId = (typeof RBAC_MODULE_IDS)[number];

export const RBAC_ACTIONS = ['view', 'create', 'edit', 'delete', 'approve', 'export', 'import'] as const;
export type RbacAction = (typeof RBAC_ACTIONS)[number];

/** Modules that only support a subset of RBAC_ACTIONS. Modules not listed
 *  here accept every action. Mirrored by `actions` on MODULES in
 *  apps/tenant-web/src/lib/orbita/rbac.ts. */
export const RBAC_MODULE_ACTIONS: Partial<Record<RbacModuleId, readonly RbacAction[]>> = {
  // A punch is always the actor's own; view/edit/approve of attendance
  // records stay on the `attendance` module.
  'time-clock': ['create'],
};

export function rbacModuleSupportsAction(module: string, action: string): boolean {
  const allowed = RBAC_MODULE_ACTIONS[module as RbacModuleId];
  return !allowed || (allowed as readonly string[]).includes(action);
}

/**
 * The plan feature a company must have before a module can be used. Modules not
 * listed here come with every plan. `notifications` is left out on purpose: its
 * feature only adds the Notifications page, while the bell works on every plan.
 * tenant-web derives the same pairs from nav-config (lib/orbita/feature-gate.ts).
 */
export const RBAC_MODULE_FEATURES: Partial<Record<RbacModuleId, string>> = {
  analytics: 'analytics',
  onboarding: 'onboarding',
  offboarding: 'offboarding',
  attendance: 'attendance',
  'time-clock': 'attendance',
  biometric: 'biometric',
  leave: 'leave',
  overtime: 'overtime',
  schedules: 'schedules',
  payroll: 'payroll',
  expense: 'expenses',
  'leave-encashment': 'leave-encashment',
  benefits: 'benefits',
  performance: 'performance',
  succession: 'succession',
  workforce: 'workforce',
  'team-pulse': 'team-pulse',
  recognition: 'recognition',
  disciplinary: 'disciplinary',
  wellness: 'wellness',
  job: 'recruitment',
  interviews: 'interviews',
  projects: 'projects',
  communication: 'communication',
  announcements: 'announcements',
  compliance: 'compliance',
  'audit-logs': 'audit-logs',
  document: 'documents',
  asset: 'assets',
};

/** Whether a plan with these features includes the module. */
export function planIncludesModule(module: string, features: readonly string[]): boolean {
  const feature = RBAC_MODULE_FEATURES[module as RbacModuleId];
  return !feature || features.includes(feature);
}

export type RbacScope = 'own' | 'team' | 'department' | 'all';

export type RbacFieldMode = 'all' | 'include' | 'exclude';

export interface SeedPermission {
  module: string;
  action: RbacAction;
  scope: RbacScope;
  /** Defaults to 'all' (no field restriction) when omitted. */
  fieldMode?: RbacFieldMode;
  /** Catalog field ids (MODULES[module].fields[].id in rbac.ts), meaningful when fieldMode != 'all'. */
  fieldList?: string[];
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
  return modules.flatMap((module) =>
    actions
      .filter((action) => rbacModuleSupportsAction(module, action))
      .map((action) => ({ module, action, scope })),
  );
}

// Tenant-wide structural modules excluded from the HR Manager's blanket
// grant below — `workspace` (RBAC-B7) is Super-Admin-only by default; a
// tenant can still delegate it explicitly via a custom role in Roles &
// Permissions, but the default seed shouldn't hand it to HR Manager for free
// the moment the module becomes enforceable.
const HR_MANAGER_EXCLUDED_MODULES = ['workspace'] as const;

// Self-service clock-in/out/break. Separate from attendance:create (which also
// means "record attendance for anyone") so managing attendance no longer
// implies having a punch clock. Granted to every role whose holders are
// employees who punch; Super Admin is left out — owners opt in from
// Settings → Roles & Permissions if they clock in.
const TIME_CLOCK_GRANT: SeedPermission = { module: 'time-clock', action: 'create', scope: 'own' };

// Everyone can chat within their workspace. `edit` and `delete` are left out:
// they reach into channels the holder doesn't run.
const CHAT_GRANTS = perms(['communication'], ['view', 'create'], 'all');

// Modules where an employee can create their own records (requests).
// `employee` is intentionally NOT here — employees can view their own record
// but never create employee records.
const SELF_SERVICE_MODULES = ['leave', 'attendance', 'expense', 'document', 'overtime', 'leave-encashment', 'recognition'] as const;
// Modules an employee can only ever read their own record of (payslip,
// benefit enrollment) — enrollment/requests go through their own endpoints,
// not a generic "create" grant.
const READ_ONLY_MODULES = ['employee', 'dashboard', 'announcements', 'notifications', 'payroll', 'benefits'] as const;

// Modules a People Manager reads across their direct reports.
const MANAGER_TEAM_MODULES = [
  'employee', 'leave', 'attendance', 'performance', 'expense',
  'document', 'team', 'overtime', 'leave-encashment', 'payroll', 'benefits', 'offboarding',
  'projects', 'onboarding',
] as const;

// Asset catalog fields marked `sensitive: true` in rbac.ts (value, purchase
// cost, vendor, depreciation) — hidden by default from the plain Employee
// role so an employee sees their assigned equipment without its price.
const ASSET_SENSITIVE_FIELDS = ['value', 'purchase_cost', 'vendor', 'depreciation'];

// Bank details of a manager's reports: nothing a manager approves needs them.
// Their own stay visible (getOwnFieldRule in tenant-api's fieldAccess.ts).
const MANAGER_HIDDEN_FIELDS: Record<string, string[]> = {
  employee: ['bank_details'],
  payroll: ['bank_account'],
};

/** Default system roles seeded into every tenant. */
export function buildSystemRoles(): SeedRole[] {
  return [
    {
      name: SUPER_ADMIN_ROLE_NAME,
      description: 'Full access to everything',
      color: 'from-rose-500 to-red-600',
      isSystem: true,
      canonicalRole: 'ADMIN',
      permissions: perms(
        RBAC_MODULE_IDS.filter((m) => m !== 'time-clock'),
        RBAC_ACTIONS,
        'all',
      ),
    },
    {
      name: 'HR Manager',
      description: 'Manage employees, leave, performance and HR workflows',
      color: 'from-violet-500 to-purple-600',
      isSystem: true,
      canonicalRole: 'HR',
      permissions: [
        ...perms(
          RBAC_MODULE_IDS.filter(
            (m) => m !== 'time-clock' && !(HR_MANAGER_EXCLUDED_MODULES as readonly string[]).includes(m),
          ),
          ['view', 'create', 'edit', 'approve', 'export'],
          'all',
        ),
        TIME_CLOCK_GRANT,
      ],
    },
    {
      name: 'People Manager',
      description: 'View & approve for own team',
      color: 'from-emerald-500 to-teal-600',
      isSystem: true,
      canonicalRole: 'MANAGER',
      permissions: [
        ...perms(MANAGER_TEAM_MODULES, ['view', 'approve'], 'team').map((p): SeedPermission =>
          p.action === 'view' && MANAGER_HIDDEN_FIELDS[p.module]
            ? { ...p, fieldMode: 'exclude', fieldList: MANAGER_HIDDEN_FIELDS[p.module] }
            : p,
        ),
        // A manager is an employee too: they file their own leave, expenses,
        // overtime, documents, encashment and manual attendance like anyone else.
        // Without this they could approve their team's leave but not request
        // their own. (recognition is granted wider, just below.)
        ...perms(SELF_SERVICE_MODULES.filter((m) => m !== 'recognition'), ['create'], 'own'),
        ...perms(['recognition'], ['view', 'create'], 'all'),
        // A manager's dashboard aggregates their direct reports, not just
        // themselves — dashboardService resolves row visibility from this grant.
        ...perms(['dashboard'], ['view'], 'team'),
        // Only the read-only modules NOT already granted at 'team' above. Permission
        // is unique on (roleId, module, action), so listing a module here as well as
        // in MANAGER_TEAM_MODULES makes the seed's upsert overwrite the 'team' scope
        // with 'own' — which is how employee/payroll/benefits:view silently became
        // own-scoped for managers.
        ...perms(
          READ_ONLY_MODULES.filter(
            (m) => m !== 'dashboard' && !(MANAGER_TEAM_MODULES as readonly string[]).includes(m),
          ),
          ['view'],
          'own',
        ),
        { module: 'org-chart', action: 'view', scope: 'all' },
        // Team-scope asset visibility (equipment assigned to the manager or
        // their direct reports) — full field detail, no default restriction.
        { module: 'asset', action: 'view', scope: 'team' },
        ...CHAT_GRANTS,
        TIME_CLOCK_GRANT,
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
        { module: 'org-chart', action: 'view', scope: 'all' },
        { module: 'offboarding', action: 'view', scope: 'own' },
        // Dashboard "own" widgets (my tasks, my review, my onboarding checklist) —
        // employees only ever see their own record of these, never a create grant.
        { module: 'projects', action: 'view', scope: 'own' },
        { module: 'performance', action: 'view', scope: 'own' },
        { module: 'onboarding', action: 'view', scope: 'own' },
        // Own-scope asset visibility (equipment currently assigned to them),
        // with price/vendor/depreciation hidden by default.
        { module: 'asset', action: 'view', scope: 'own', fieldMode: 'exclude', fieldList: ASSET_SENSITIVE_FIELDS },
        ...CHAT_GRANTS,
        TIME_CLOCK_GRANT,
      ],
    },
  ];
}
