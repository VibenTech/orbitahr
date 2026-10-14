/**
 * Tenant feature flags persisted on the master tenant row (platform API).
 * `id` is stored in DB; `label` (and optional `hint`) are for Admin Web only.
 * 
 * Core modules (Dashboard, Employees, Settings, Team, Org Chart) are always
 * enabled and not listed here. Every other tenant-web module has a feature flag.
 */
const TENANT_FEATURE_OPTIONS_RAW = [
  { id: 'dev-test', label: 'Dev tests', module: 'Developer tools' },
  
  // Analytics & Reporting
  { id: 'analytics', label: 'Analytics & reporting', module: 'Overview' },
  
  // People
  { id: 'onboarding', label: 'Onboarding workflows', module: 'People' },
  { id: 'offboarding', label: 'Offboarding & exit management', module: 'People' },
  
  // Time tracking
  { id: 'attendance', label: 'Attendance tracking', module: 'Time' },
  { id: 'biometric', label: 'Biometric device sync', module: 'Time' },
  { id: 'leave', label: 'Leave management', module: 'Time' },
  { id: 'overtime', label: 'Overtime tracking & approval', module: 'Time' },
  { id: 'schedules', label: 'Shift & roster management', module: 'Time' },
  
  // Compensation
  { id: 'payroll', label: 'Payroll processing', module: 'Compensation' },
  { id: 'expenses', label: 'Expense claims & approvals', module: 'Compensation' },
  { id: 'leave-encashment', label: 'Leave encashment', module: 'Compensation' },
  { id: 'benefits', label: 'Benefits & perks administration', module: 'Compensation' },
  
  // Talent management
  { id: 'performance', label: 'Performance reviews', module: 'Talent' },
  { id: 'succession', label: 'Succession planning', module: 'Talent' },
  { id: 'workforce', label: 'Workforce planning', module: 'Talent' },
  { id: 'team-pulse', label: 'Team pulse & engagement', module: 'Talent' },
  { id: 'recognition', label: 'Recognition & rewards', module: 'Talent' },
  { id: 'disciplinary', label: 'Disciplinary actions', module: 'Talent' },
  { id: 'wellness', label: 'Wellness programs', module: 'Talent' },
  
  // Hiring
  { id: 'recruitment', label: 'Recruitment / jobs', module: 'Hiring' },
  { id: 'interviews', label: 'Interview scheduling', module: 'Hiring' },
  {
    id: 'job-api-tester',
    label: 'Career site API tester',
    module: 'Hiring',
    hint:
      'Lets workspace admins open Jobs → API test in tenant-web to call the public careers API (GET/POST). Recruitment must also be enabled for that tenant.',
  },
  
  // Work & collaboration
  { id: 'projects', label: 'Projects & task tracking', module: 'Work' },
  { id: 'communication', label: 'Internal messaging', module: 'Work' },
  { id: 'announcements', label: 'Company announcements', module: 'Work' },
  { id: 'marketing', label: 'Email campaigns & mailing', module: 'Work' },
  
  // Compliance & audit
  { id: 'compliance', label: 'Compliance & policy tracking', module: 'Compliance' },
  { id: 'notifications', label: 'Notifications center', module: 'Compliance' },
  { id: 'audit-logs', label: 'Audit logs & change history', module: 'Compliance' },
  
  // Resources
  { id: 'documents', label: 'Document repository', module: 'Resources' },
  { id: 'assets', label: 'Asset & inventory tracking', module: 'Resources' },
] as const;

export type TenantFeatureId = (typeof TENANT_FEATURE_OPTIONS_RAW)[number]['id'];

/** Use this export in UI; optional `hint` is modeled explicitly so consumers can use `opt.hint`. */
export const TENANT_FEATURE_OPTIONS: ReadonlyArray<{
  id: TenantFeatureId;
  label: string;
  module: string;
  hint?: string;
}> = TENANT_FEATURE_OPTIONS_RAW;

/** Ordered ids for payloads and “enable all”. */
export const TENANT_FEATURE_IDS: TenantFeatureId[] = TENANT_FEATURE_OPTIONS.map((o) => o.id);

/** Human-readable label for tenant detail badges; falls back to the raw stored id. */
export function tenantFeatureLabel(featureId: string): string {
  const found = TENANT_FEATURE_OPTIONS.find((o) => o.id === featureId);
  return found?.label ?? featureId;
}
