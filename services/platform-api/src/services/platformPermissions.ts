export const PLATFORM_PERMISSION_CATALOG = [
  { key: 'dashboard.view', area: 'Dashboard', label: 'View platform dashboard' },
  { key: 'tenants.view', area: 'Tenants', label: 'View tenants and features' },
  { key: 'tenants.create', area: 'Tenants', label: 'Create tenants' },
  { key: 'tenants.edit', area: 'Tenants', label: 'Edit tenant details and plans' },
  { key: 'tenants.manage_status', area: 'Tenants', label: 'Activate or suspend tenants' },
  { key: 'tenants.delete', area: 'Tenants', label: 'Delete tenants' },
  { key: 'tenants.create_admin', area: 'Tenants', label: 'Create tenant administrators' },
  { key: 'tenants.reset_admin_password', area: 'Tenants', label: 'Reset tenant administrator passwords' },
  { key: 'tenants.resend_credentials', area: 'Tenants', label: 'Resend tenant credentials' },
  { key: 'tenants.view_usage', area: 'Tenants', label: 'View tenant usage' },
  { key: 'tenants.impersonate', area: 'Tenants', label: 'Impersonate tenant administrators' },
  { key: 'demo_requests.view', area: 'Demo Requests', label: 'View demo requests' },
  { key: 'demo_requests.update', area: 'Demo Requests', label: 'Update demo status and notes' },
  { key: 'demo_requests.resend_confirmation', area: 'Demo Requests', label: 'Resend confirmation emails' },
  { key: 'demo_requests.convert', area: 'Demo Requests', label: 'Convert demo requests into tenants' },
  { key: 'marketing.view', area: 'Marketing', label: 'View marketing leads and campaigns' },
  { key: 'marketing.manage_leads', area: 'Marketing', label: 'All lead management actions (legacy)' },
  { key: 'marketing.manage_campaigns', area: 'Marketing', label: 'Create campaigns' },
  { key: 'marketing.create_leads', area: 'Marketing', label: 'Create and import leads' },
  { key: 'marketing.edit_leads', area: 'Marketing', label: 'Edit leads and add notes' },
  { key: 'marketing.assign_leads', area: 'Marketing', label: 'Assign leads to team members' },
  { key: 'marketing.view_all_leads', area: 'Marketing', label: 'View all leads (otherwise assigned leads only)' },
  { key: 'marketing.manage_tasks', area: 'Marketing', label: 'Create and complete follow-up tasks' },
  { key: 'marketing.export_leads', area: 'Marketing', label: 'Export accessible leads' },
  { key: 'marketing.manage_audiences', area: 'Marketing', label: 'Manage saved audiences' },
  { key: 'marketing.approve', area: 'Marketing', label: 'Approve campaigns for sending' },
  { key: 'marketing.manage_automations', area: 'Marketing', label: 'Manage follow-up automations' },
  { key: 'marketing.send_test', area: 'Marketing', label: 'Send test campaigns' },
  { key: 'marketing.broadcast', area: 'Marketing', label: 'Send campaigns to audiences' },
  { key: 'mail.view_settings', area: 'SMTP & Mail', label: 'View SMTP settings' },
  { key: 'mail.manage_settings', area: 'SMTP & Mail', label: 'Change SMTP settings' },
  { key: 'mail.test_connection', area: 'SMTP & Mail', label: 'Send SMTP test emails' },
  { key: 'mail.view_logs', area: 'SMTP & Mail', label: 'View mail logs' },
  { key: 'templates.view', area: 'Email Templates', label: 'View email templates' },
  { key: 'templates.manage', area: 'Email Templates', label: 'All template management actions (legacy)' },
  { key: 'templates.create', area: 'Email Templates', label: 'Create templates' },
  { key: 'templates.edit', area: 'Email Templates', label: 'Edit templates' },
  { key: 'templates.archive', area: 'Email Templates', label: 'Archive templates' },
  { key: 'templates.manage_branding', area: 'Email Templates', label: 'Change the email brand logo' },
  { key: 'templates.upload_images', area: 'Email Templates', label: 'Upload template images' },
  { key: 'templates.publish', area: 'Email Templates', label: 'Publish email templates' },
  { key: 'templates.send', area: 'Email Templates', label: 'Send a template to one recipient' },
  { key: 'storage.view', area: 'Storage', label: 'View website media and tenant storage usage' },
  { key: 'storage.view_tenant_media', area: 'Storage', label: 'View tenant media files' },
  { key: 'storage.manage_limits', area: 'Storage', label: 'Change plan storage limits and tenant overrides' },
  { key: 'cms.access', area: 'Website CMS', label: 'Access CMS; CMS workflow role still applies' },
  { key: 'platform_access.manage', area: 'Platform Access', label: 'Manage platform roles and admin accounts (CMS Owner required)' },
] as const;

export type PlatformPermission = (typeof PLATFORM_PERMISSION_CATALOG)[number]['key'];
export const PLATFORM_PERMISSION_KEYS = PLATFORM_PERMISSION_CATALOG.map((permission) => permission.key) as PlatformPermission[];

export const ALL_PLATFORM_PERMISSIONS = [...PLATFORM_PERMISSION_KEYS];
export const STANDARD_PLATFORM_PERMISSIONS = PLATFORM_PERMISSION_KEYS.filter((key) => key !== 'platform_access.manage');

/** Preserve existing roles while allowing new roles to grant each action separately. */
export function expandPlatformPermissions(keys: string[]): PlatformPermission[] {
  const known = new Set<string>(PLATFORM_PERMISSION_KEYS);
  const expanded = new Set(keys.filter((key): key is PlatformPermission => known.has(key)));
  if (expanded.has('templates.manage')) {
    for (const key of ['templates.create', 'templates.edit', 'templates.archive', 'templates.manage_branding', 'templates.upload_images'] as const) expanded.add(key);
  }
  if (expanded.has('marketing.manage_leads')) {
    for (const key of ['marketing.create_leads', 'marketing.edit_leads', 'marketing.assign_leads', 'marketing.view_all_leads', 'marketing.manage_tasks', 'marketing.export_leads'] as const) expanded.add(key);
  }
  if (expanded.has('marketing.manage_campaigns')) expanded.add('marketing.manage_audiences');
  if (expanded.has('marketing.broadcast')) expanded.add('marketing.approve');
  if (keys.includes('platform_access.manage')) expanded.add('marketing.manage_automations');
  return [...expanded];
}
