/**
 * Tenant feature flags persisted on the master tenant row (platform API).
 * `id` is stored in DB; `label` (and optional `hint`) are for Admin Web only.
 * 
 * Core modules (Dashboard, Employees, Settings, Team, Org Chart) are always
 * enabled and not listed here. Every other tenant-web module has a feature flag.
 */
const TENANT_FEATURE_OPTIONS_RAW = [
  { id: 'dev-test', label: 'Dev tests' },
  
  // Analytics & Reporting
  { id: 'analytics', label: 'Analytics & reporting' },
  
  // People
  { id: 'onboarding', label: 'Onboarding workflows' },
  { id: 'offboarding', label: 'Offboarding & exit management' },
  
  // Time tracking
  { id: 'attendance', label: 'Attendance tracking' },
  { id: 'biometric', label: 'Biometric device sync' },
  { id: 'leave', label: 'Leave management' },
  { id: 'overtime', label: 'Overtime tracking & approval' },
  { id: 'schedules', label: 'Shift & roster management' },
  
  // Compensation
  { id: 'payroll', label: 'Payroll processing' },
  { id: 'expenses', label: 'Expense claims & approvals' },
  { id: 'leave-encashment', label: 'Leave encashment' },
  { id: 'benefits', label: 'Benefits & perks administration' },
  
  // Talent management
  { id: 'performance', label: 'Performance reviews' },
  { id: 'succession', label: 'Succession planning' },
  { id: 'workforce', label: 'Workforce planning' },
  { id: 'team-pulse', label: 'Team pulse & engagement' },
  { id: 'recognition', label: 'Recognition & rewards' },
  { id: 'disciplinary', label: 'Disciplinary actions' },
  { id: 'wellness', label: 'Wellness programs' },
  
  // Hiring
  { id: 'recruitment', label: 'Recruitment / jobs' },
  { id: 'interviews', label: 'Interview scheduling' },
  {
    id: 'job-api-tester',
    label: 'Career site API tester',
    hint:
      'Lets workspace admins open Jobs → API test in tenant-web to call the public careers API (GET/POST). Recruitment must also be enabled for that tenant.',
  },
  
  // Work & collaboration
  { id: 'projects', label: 'Projects & task tracking' },
  { id: 'communication', label: 'Internal messaging' },
  { id: 'announcements', label: 'Company announcements' },
  { id: 'marketing', label: 'Email campaigns & mailing' },
  
  // Compliance & audit
  { id: 'compliance', label: 'Compliance & policy tracking' },
  { id: 'notifications', label: 'Notifications center' },
  { id: 'audit-logs', label: 'Audit logs & change history' },
  
  // Resources
  { id: 'documents', label: 'Document repository' },
  { id: 'assets', label: 'Asset & inventory tracking' },
] as const;

export type TenantFeatureId = (typeof TENANT_FEATURE_OPTIONS_RAW)[number]['id'];

/** Use this export in UI; optional `hint` is modeled explicitly so consumers can use `opt.hint`. */
export const TENANT_FEATURE_OPTIONS: ReadonlyArray<{
  id: TenantFeatureId;
  label: string;
  hint?: string;
}> = TENANT_FEATURE_OPTIONS_RAW;

/** Ordered ids for payloads and “enable all”. */
export const TENANT_FEATURE_IDS: TenantFeatureId[] = TENANT_FEATURE_OPTIONS.map((o) => o.id);

/** Human-readable label for tenant detail badges; falls back to the raw stored id. */
export function tenantFeatureLabel(featureId: string): string {
  const found = TENANT_FEATURE_OPTIONS.find((o) => o.id === featureId);
  return found?.label ?? featureId;
}
