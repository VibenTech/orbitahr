-- AlterTable
ALTER TABLE "permissions" ADD COLUMN     "isDeprecated" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "roles" ADD COLUMN     "isSuperAdmin" BOOLEAN NOT NULL DEFAULT false;

-- ─── Insert Granular Permissions ───────────────────────────────────────────
INSERT INTO "permissions" ("id", "key", "label", "group") VALUES
  ('10000000-0000-0000-0000-000000000100', 'workspace:member', 'Workspace Member', 'General'),
  ('10000000-0000-0000-0000-000000000101', 'employees:view', 'View Employees', 'Employees'),
  ('10000000-0000-0000-0000-000000000102', 'employees:view_details', 'View Employee Details', 'Employees'),
  ('10000000-0000-0000-0000-000000000103', 'employees:create', 'Create Employee', 'Employees'),
  ('10000000-0000-0000-0000-000000000104', 'employees:edit', 'Edit Employee', 'Employees'),
  ('10000000-0000-0000-0000-000000000105', 'employees:delete', 'Delete Employee', 'Employees'),
  ('10000000-0000-0000-0000-000000000106', 'employees:import', 'Import Employees', 'Employees'),
  ('10000000-0000-0000-0000-000000000107', 'employees:export', 'Export Employees', 'Employees'),
  ('10000000-0000-0000-0000-000000000110', 'attendance:create', 'Create Attendance Record', 'Attendance'),
  ('10000000-0000-0000-0000-000000000111', 'attendance:edit', 'Edit Attendance Record', 'Attendance'),
  ('10000000-0000-0000-0000-000000000112', 'attendance:delete', 'Delete Attendance Record', 'Attendance'),
  ('10000000-0000-0000-0000-000000000113', 'attendance:manage_rules', 'Manage Attendance Rules', 'Attendance'),
  ('10000000-0000-0000-0000-000000000120', 'leave:create', 'Create Leave Request', 'Leave'),
  ('10000000-0000-0000-0000-000000000121', 'leave:edit', 'Edit Leave Request', 'Leave'),
  ('10000000-0000-0000-0000-000000000122', 'leave:delete', 'Delete Leave Request', 'Leave'),
  ('10000000-0000-0000-0000-000000000123', 'leave:manage_types', 'Manage Leave Types', 'Leave'),
  ('10000000-0000-0000-0000-000000000130', 'payroll:create', 'Create Payroll', 'Payroll'),
  ('10000000-0000-0000-0000-000000000131', 'payroll:edit', 'Edit Payroll', 'Payroll'),
  ('10000000-0000-0000-0000-000000000132', 'payroll:delete', 'Delete Payroll', 'Payroll'),
  ('10000000-0000-0000-0000-000000000133', 'payroll:generate', 'Generate Payroll', 'Payroll'),
  ('10000000-0000-0000-0000-000000000134', 'payroll:process', 'Process Payroll', 'Payroll'),
  ('10000000-0000-0000-0000-000000000135', 'payroll:mark_paid', 'Mark Payroll Paid', 'Payroll'),
  ('10000000-0000-0000-0000-000000000136', 'payroll:send_emails', 'Send Payroll Emails', 'Payroll'),
  ('10000000-0000-0000-0000-000000000137', 'payroll:export', 'Export Payroll', 'Payroll'),
  ('10000000-0000-0000-0000-000000000140', 'jobs:view', 'View Jobs', 'Jobs'),
  ('10000000-0000-0000-0000-000000000141', 'jobs:view_details', 'View Job Details', 'Jobs'),
  ('10000000-0000-0000-0000-000000000142', 'jobs:create', 'Create Job', 'Jobs'),
  ('10000000-0000-0000-0000-000000000143', 'jobs:edit', 'Edit Job', 'Jobs'),
  ('10000000-0000-0000-0000-000000000144', 'jobs:delete', 'Delete Job', 'Jobs'),
  ('10000000-0000-0000-0000-000000000145', 'jobs:publish', 'Publish Job', 'Jobs'),
  ('10000000-0000-0000-0000-000000000150', 'projects:create', 'Create Project', 'Projects'),
  ('10000000-0000-0000-0000-000000000151', 'projects:edit', 'Edit Project', 'Projects'),
  ('10000000-0000-0000-0000-000000000152', 'projects:delete', 'Delete Project', 'Projects'),
  ('10000000-0000-0000-0000-000000000160', 'assets:create', 'Create Asset', 'Assets'),
  ('10000000-0000-0000-0000-000000000161', 'assets:edit', 'Edit Asset', 'Assets'),
  ('10000000-0000-0000-0000-000000000162', 'assets:delete', 'Delete Asset', 'Assets'),
  ('10000000-0000-0000-0000-000000000170', 'roles:view', 'View Roles', 'Roles'),
  ('10000000-0000-0000-0000-000000000171', 'roles:create', 'Create Role', 'Roles'),
  ('10000000-0000-0000-0000-000000000172', 'roles:edit', 'Edit Role', 'Roles'),
  ('10000000-0000-0000-0000-000000000173', 'roles:delete', 'Delete Role', 'Roles'),
  ('10000000-0000-0000-0000-000000000180', 'settings:view', 'View Settings', 'Settings'),
  ('10000000-0000-0000-0000-000000000181', 'settings:edit', 'Edit Settings', 'Settings'),
  ('10000000-0000-0000-0000-000000000190', 'offboarding:view', 'View Offboarding', 'Offboarding'),
  ('10000000-0000-0000-0000-000000000191', 'offboarding:create', 'Create Offboarding', 'Offboarding'),
  ('10000000-0000-0000-0000-000000000192', 'offboarding:edit', 'Edit Offboarding', 'Offboarding'),
  ('10000000-0000-0000-0000-000000000193', 'offboarding:delete', 'Delete Offboarding', 'Offboarding'),
  ('10000000-0000-0000-0000-000000000194', 'offboarding:process', 'Process Offboarding', 'Offboarding'),
  ('10000000-0000-0000-0000-000000000200', 'disciplinary:view', 'View Disciplinary Actions', 'Disciplinary'),
  ('10000000-0000-0000-0000-000000000201', 'disciplinary:create', 'Create Disciplinary Action', 'Disciplinary'),
  ('10000000-0000-0000-0000-000000000202', 'disciplinary:edit', 'Edit Disciplinary Action', 'Disciplinary'),
  ('10000000-0000-0000-0000-000000000203', 'disciplinary:delete', 'Delete Disciplinary Action', 'Disciplinary'),
  ('10000000-0000-0000-0000-000000000210', 'expenses:view', 'View Expenses', 'Expenses'),
  ('10000000-0000-0000-0000-000000000211', 'expenses:create', 'Create Expense Claim', 'Expenses'),
  ('10000000-0000-0000-0000-000000000212', 'expenses:edit', 'Edit Expense Claim', 'Expenses'),
  ('10000000-0000-0000-0000-000000000213', 'expenses:delete', 'Delete Expense Claim', 'Expenses'),
  ('10000000-0000-0000-0000-000000000214', 'expenses:approve', 'Approve Expense Claim', 'Expenses'),
  ('10000000-0000-0000-0000-000000000220', 'compliance:view', 'View Compliance', 'Compliance'),
  ('10000000-0000-0000-0000-000000000221', 'compliance:create', 'Create Compliance Record', 'Compliance'),
  ('10000000-0000-0000-0000-000000000222', 'compliance:edit', 'Edit Compliance Record', 'Compliance'),
  ('10000000-0000-0000-0000-000000000223', 'compliance:delete', 'Delete Compliance Record', 'Compliance')
ON CONFLICT ("key") DO NOTHING;

-- ─── Deprecate Coarse Keys ───────────────────────────────────────────────────
UPDATE "permissions"
SET "isDeprecated" = true
WHERE "key" IN (
  'employees:manage',
  'payroll:manage',
  'jobs:manage',
  'settings:manage',
  'projects:manage',
  'assets:manage'
);

-- ─── Backfill role_permissions ───────────────────────────────────────────────
INSERT INTO "role_permissions" ("roleId", "permissionId")
SELECT rp."roleId", p_new.id
FROM "role_permissions" rp
JOIN "permissions" p_old ON rp."permissionId" = p_old.id
JOIN "permissions" p_new ON (
     (p_old.key = 'employees:manage' AND p_new.key LIKE 'employees:%') OR
     (p_old.key = 'payroll:manage' AND p_new.key LIKE 'payroll:%') OR
     (p_old.key = 'jobs:manage' AND p_new.key LIKE 'jobs:%') OR
     (p_old.key = 'settings:manage' AND p_new.key LIKE 'settings:%') OR
     (p_old.key = 'projects:manage' AND p_new.key LIKE 'projects:%') OR
     (p_old.key = 'assets:manage' AND p_new.key LIKE 'assets:%') OR
     (p_old.key = 'roles:manage' AND p_new.key LIKE 'roles:%')
)
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

-- ─── Backfill position_permissions ───────────────────────────────────────────
INSERT INTO "position_permissions" ("positionId", "permissionId")
SELECT pp."positionId", p_new.id
FROM "position_permissions" pp
JOIN "permissions" p_old ON pp."permissionId" = p_old.id
JOIN "permissions" p_new ON (
     (p_old.key = 'employees:manage' AND p_new.key LIKE 'employees:%') OR
     (p_old.key = 'payroll:manage' AND p_new.key LIKE 'payroll:%') OR
     (p_old.key = 'jobs:manage' AND p_new.key LIKE 'jobs:%') OR
     (p_old.key = 'settings:manage' AND p_new.key LIKE 'settings:%') OR
     (p_old.key = 'projects:manage' AND p_new.key LIKE 'projects:%') OR
     (p_old.key = 'assets:manage' AND p_new.key LIKE 'assets:%') OR
     (p_old.key = 'roles:manage' AND p_new.key LIKE 'roles:%')
)
ON CONFLICT ("positionId", "permissionId") DO NOTHING;

-- ─── Backfill permission_group_permissions ───────────────────────────────────
INSERT INTO "permission_group_permissions" ("groupId", "permissionId")
SELECT pgp."groupId", p_new.id
FROM "permission_group_permissions" pgp
JOIN "permissions" p_old ON pgp."permissionId" = p_old.id
JOIN "permissions" p_new ON (
     (p_old.key = 'employees:manage' AND p_new.key LIKE 'employees:%') OR
     (p_old.key = 'payroll:manage' AND p_new.key LIKE 'payroll:%') OR
     (p_old.key = 'jobs:manage' AND p_new.key LIKE 'jobs:%') OR
     (p_old.key = 'settings:manage' AND p_new.key LIKE 'settings:%') OR
     (p_old.key = 'projects:manage' AND p_new.key LIKE 'projects:%') OR
     (p_old.key = 'assets:manage' AND p_new.key LIKE 'assets:%') OR
     (p_old.key = 'roles:manage' AND p_new.key LIKE 'roles:%')
)
ON CONFLICT ("groupId", "permissionId") DO NOTHING;

-- ─── Backfill user_permissions ───────────────────────────────────────────────
INSERT INTO "user_permissions" ("userId", "permissionId", "expiresAt", "createdAt", "updatedAt")
SELECT up."userId", p_new.id, up."expiresAt", up."createdAt", up."updatedAt"
FROM "user_permissions" up
JOIN "permissions" p_old ON up."permissionId" = p_old.id
JOIN "permissions" p_new ON (
     (p_old.key = 'employees:manage' AND p_new.key LIKE 'employees:%') OR
     (p_old.key = 'payroll:manage' AND p_new.key LIKE 'payroll:%') OR
     (p_old.key = 'jobs:manage' AND p_new.key LIKE 'jobs:%') OR
     (p_old.key = 'settings:manage' AND p_new.key LIKE 'settings:%') OR
     (p_old.key = 'projects:manage' AND p_new.key LIKE 'projects:%') OR
     (p_old.key = 'assets:manage' AND p_new.key LIKE 'assets:%') OR
     (p_old.key = 'roles:manage' AND p_new.key LIKE 'roles:%')
)
ON CONFLICT ("userId", "permissionId") DO NOTHING;

-- ─── Seed Default Permission Groups ──────────────────────────────────────────
INSERT INTO "permission_groups" ("id", "name", "description", "createdAt", "updatedAt") VALUES
  ('30000000-0000-0000-0000-000000000001', 'Employees — full', 'Full access to employees management', NOW(), NOW()),
  ('30000000-0000-0000-0000-000000000002', 'Attendance — full', 'Full access to attendance records and rules', NOW(), NOW()),
  ('30000000-0000-0000-0000-000000000003', 'Leave — full', 'Full access to leave requests and configurations', NOW(), NOW()),
  ('30000000-0000-0000-0000-000000000004', 'Leave — approvals only', 'Access to view team leave and perform approvals', NOW(), NOW()),
  ('30000000-0000-0000-0000-000000000005', 'Payroll — full', 'Full access to payroll management', NOW(), NOW()),
  ('30000000-0000-0000-0000-000000000006', 'Jobs — full', 'Full access to job board and recruitment management', NOW(), NOW()),
  ('30000000-0000-0000-0000-000000000007', 'Projects — full', 'Full access to project management', NOW(), NOW()),
  ('30000000-0000-0000-0000-000000000008', 'Assets — full', 'Full access to assets management', NOW(), NOW()),
  ('30000000-0000-0000-0000-000000000009', 'Roles — full', 'Full access to role and permission configuration', NOW(), NOW()),
  ('30000000-0000-0000-0000-000000000010', 'Settings — full', 'Full access to workspace settings', NOW(), NOW()),
  ('30000000-0000-0000-0000-000000000011', 'Offboarding — full', 'Full access to offboarding processes', NOW(), NOW()),
  ('30000000-0000-0000-0000-000000000012', 'Disciplinary — full', 'Full access to disciplinary records', NOW(), NOW()),
  ('30000000-0000-0000-0000-000000000013', 'Expenses — full', 'Full access to expense claim processing', NOW(), NOW()),
  ('30000000-0000-0000-0000-000000000014', 'Compliance — full', 'Full access to compliance records', NOW(), NOW())
ON CONFLICT ("name") DO NOTHING;

-- Map permissions to default groups
INSERT INTO "permission_group_permissions" ("groupId", "permissionId")
SELECT '30000000-0000-0000-0000-000000000001', id FROM "permissions" WHERE key LIKE 'employees:%' ON CONFLICT DO NOTHING;

INSERT INTO "permission_group_permissions" ("groupId", "permissionId")
SELECT '30000000-0000-0000-0000-000000000002', id FROM "permissions" WHERE key LIKE 'attendance:%' ON CONFLICT DO NOTHING;

INSERT INTO "permission_group_permissions" ("groupId", "permissionId")
SELECT '30000000-0000-0000-0000-000000000003', id FROM "permissions" WHERE key LIKE 'leave:%' ON CONFLICT DO NOTHING;

INSERT INTO "permission_group_permissions" ("groupId", "permissionId")
VALUES 
  ('30000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000008'), -- leave:view_team
  ('30000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000010')  -- leave:approve_team
ON CONFLICT DO NOTHING;

INSERT INTO "permission_group_permissions" ("groupId", "permissionId")
SELECT '30000000-0000-0000-0000-000000000005', id FROM "permissions" WHERE key LIKE 'payroll:%' ON CONFLICT DO NOTHING;

INSERT INTO "permission_group_permissions" ("groupId", "permissionId")
SELECT '30000000-0000-0000-0000-000000000006', id FROM "permissions" WHERE key LIKE 'jobs:%' ON CONFLICT DO NOTHING;

INSERT INTO "permission_group_permissions" ("groupId", "permissionId")
SELECT '30000000-0000-0000-0000-000000000007', id FROM "permissions" WHERE key LIKE 'projects:%' ON CONFLICT DO NOTHING;

INSERT INTO "permission_group_permissions" ("groupId", "permissionId")
SELECT '30000000-0000-0000-0000-000000000008', id FROM "permissions" WHERE key LIKE 'assets:%' ON CONFLICT DO NOTHING;

INSERT INTO "permission_group_permissions" ("groupId", "permissionId")
SELECT '30000000-0000-0000-0000-000000000009', id FROM "permissions" WHERE key LIKE 'roles:%' ON CONFLICT DO NOTHING;

INSERT INTO "permission_group_permissions" ("groupId", "permissionId")
SELECT '30000000-0000-0000-0000-000000000010', id FROM "permissions" WHERE key LIKE 'settings:%' ON CONFLICT DO NOTHING;

INSERT INTO "permission_group_permissions" ("groupId", "permissionId")
SELECT '30000000-0000-0000-0000-000000000011', id FROM "permissions" WHERE key LIKE 'offboarding:%' ON CONFLICT DO NOTHING;

INSERT INTO "permission_group_permissions" ("groupId", "permissionId")
SELECT '30000000-0000-0000-0000-000000000012', id FROM "permissions" WHERE key LIKE 'disciplinary:%' ON CONFLICT DO NOTHING;

INSERT INTO "permission_group_permissions" ("groupId", "permissionId")
SELECT '30000000-0000-0000-0000-000000000013', id FROM "permissions" WHERE key LIKE 'expenses:%' ON CONFLICT DO NOTHING;

INSERT INTO "permission_group_permissions" ("groupId", "permissionId")
SELECT '30000000-0000-0000-0000-000000000014', id FROM "permissions" WHERE key LIKE 'compliance:%' ON CONFLICT DO NOTHING;

-- ─── Mark ADMIN as Super Admin ───────────────────────────────────────────────
UPDATE "roles" SET "isSuperAdmin" = true WHERE "name" = 'ADMIN';

-- ─── Grant workspace:member to Default System Roles ─────────────────────────
INSERT INTO "role_permissions" ("roleId", "permissionId")
SELECT r.id, '10000000-0000-0000-0000-000000000100'
FROM "roles" r
WHERE r.name IN ('ADMIN', 'HR', 'MANAGER', 'EMPLOYEE')
ON CONFLICT DO NOTHING;
