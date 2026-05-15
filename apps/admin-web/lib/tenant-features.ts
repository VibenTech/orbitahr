/**
 * Tenant feature flags persisted on the master tenant row (platform API).
 * `id` is stored in DB; `label` (and optional `hint`) are for Admin Web only.
 */
const TENANT_FEATURE_OPTIONS_RAW = [
  { id: 'dev-test', label: 'Dev tests' },
  { id: 'assets', label: 'Assets' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'payroll', label: 'Payroll' },
  { id: 'leave', label: 'Leave' },
  { id: 'recruitment', label: 'Recruitment / jobs' },
  {
    id: 'job-api-tester',
    label: 'Career site API tester',
    hint:
      'Lets workspace admins open Jobs → API test in tenant-web to call the public careers API (GET/POST). Recruitment must also be enabled for that tenant.',
  },
  { id: 'communication', label: 'Communication' },
  { id: 'analytics', label: 'Analytics & reporting' },
  { id: 'performance', label: 'Performance reviews' },
  { id: 'projects', label: 'Projects' },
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
