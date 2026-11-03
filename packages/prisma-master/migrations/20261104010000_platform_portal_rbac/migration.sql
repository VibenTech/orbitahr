CREATE TABLE "PlatformRole" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "permissionKeys" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PlatformRole_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PlatformRole_name_key" ON "PlatformRole"("name");

CREATE TABLE "PlatformRoleAssignment" (
    "adminId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "assignedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PlatformRoleAssignment_pkey" PRIMARY KEY ("adminId", "roleId")
);

CREATE INDEX "PlatformRoleAssignment_roleId_idx" ON "PlatformRoleAssignment"("roleId");

ALTER TABLE "PlatformRoleAssignment"
  ADD CONSTRAINT "PlatformRoleAssignment_adminId_fkey"
  FOREIGN KEY ("adminId") REFERENCES "PlatformAdmin"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PlatformRoleAssignment"
  ADD CONSTRAINT "PlatformRoleAssignment_roleId_fkey"
  FOREIGN KEY ("roleId") REFERENCES "PlatformRole"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PlatformRoleAssignment"
  ADD CONSTRAINT "PlatformRoleAssignment_assignedById_fkey"
  FOREIGN KEY ("assignedById") REFERENCES "PlatformAdmin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "PlatformRole" ("id", "name", "description", "permissionKeys", "isSystem", "updatedAt") VALUES
  ('platform-owner', 'Platform Owner', 'Full platform portal access, including role and account administration.', ARRAY[
    'dashboard.view', 'tenants.view', 'tenants.create', 'tenants.edit', 'tenants.manage_status', 'tenants.delete',
    'tenants.create_admin', 'tenants.reset_admin_password', 'tenants.resend_credentials', 'tenants.view_usage', 'tenants.impersonate',
    'demo_requests.view', 'demo_requests.update', 'demo_requests.resend_confirmation', 'demo_requests.convert',
    'marketing.view', 'marketing.manage_leads', 'marketing.manage_campaigns', 'marketing.send_test', 'marketing.broadcast',
    'mail.view_settings', 'mail.manage_settings', 'mail.test_connection', 'mail.view_logs', 'cms.access', 'platform_access.manage'
  ], true, CURRENT_TIMESTAMP),
  ('platform-administrator', 'Platform Administrator', 'Existing platform operations access without managing platform accounts or roles.', ARRAY[
    'dashboard.view', 'tenants.view', 'tenants.create', 'tenants.edit', 'tenants.manage_status', 'tenants.delete',
    'tenants.create_admin', 'tenants.reset_admin_password', 'tenants.resend_credentials', 'tenants.view_usage', 'tenants.impersonate',
    'demo_requests.view', 'demo_requests.update', 'demo_requests.resend_confirmation', 'demo_requests.convert',
    'marketing.view', 'marketing.manage_leads', 'marketing.manage_campaigns', 'marketing.send_test', 'marketing.broadcast',
    'mail.view_settings', 'mail.manage_settings', 'mail.test_connection', 'mail.view_logs', 'cms.access'
  ], true, CURRENT_TIMESTAMP);

-- Preserve current portal access while separating CMS workflow roles from portal roles.
-- Existing CMS Owners retain account administration; other admins retain all operational access.
INSERT INTO "PlatformRoleAssignment" ("adminId", "roleId")
SELECT "id", CASE WHEN "cmsRole" = 'OWNER' THEN 'platform-owner' ELSE 'platform-administrator' END
FROM "PlatformAdmin"
ON CONFLICT ("adminId", "roleId") DO NOTHING;

CREATE TABLE "PlatformAccessEvent" (
    "id" TEXT NOT NULL,
    "actorAdminId" TEXT,
    "targetAdminId" TEXT,
    "target" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PlatformAccessEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PlatformAccessEvent_actorAdminId_createdAt_idx" ON "PlatformAccessEvent"("actorAdminId", "createdAt");
CREATE INDEX "PlatformAccessEvent_targetAdminId_createdAt_idx" ON "PlatformAccessEvent"("targetAdminId", "createdAt");

ALTER TABLE "PlatformAccessEvent"
  ADD CONSTRAINT "PlatformAccessEvent_actorAdminId_fkey"
  FOREIGN KEY ("actorAdminId") REFERENCES "PlatformAdmin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "PlatformAccessEvent"
  ADD CONSTRAINT "PlatformAccessEvent_targetAdminId_fkey"
  FOREIGN KEY ("targetAdminId") REFERENCES "PlatformAdmin"("id") ON DELETE SET NULL ON UPDATE CASCADE;
