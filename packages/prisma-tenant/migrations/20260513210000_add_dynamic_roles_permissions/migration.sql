-- ─── Phase 1: Dynamic Roles & Permissions ────────────────────────────────────
-- Creates Role, Permission, RolePermission tables.
-- Adds optional roleId to users (Phase 2 migration makes it required).
-- Seeds all system permissions and the 4 default roles.

-- Roles
CREATE TABLE "roles" (
  "id"        TEXT NOT NULL,
  "name"      TEXT NOT NULL,
  "label"     TEXT NOT NULL,
  "isSystem"  BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "roles_name_key" ON "roles"("name");

-- Permissions
CREATE TABLE "permissions" (
  "id"    TEXT NOT NULL,
  "key"   TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "group" TEXT NOT NULL,
  CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "permissions_key_key" ON "permissions"("key");

-- Join table
CREATE TABLE "role_permissions" (
  "roleId"       TEXT NOT NULL,
  "permissionId" TEXT NOT NULL,
  CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("roleId", "permissionId")
);

-- Add roleId to users (nullable until Phase 2 backfill)
ALTER TABLE "users" ADD COLUMN "roleId" TEXT;

-- Foreign keys
ALTER TABLE "role_permissions"
  ADD CONSTRAINT "role_permissions_roleId_fkey"
  FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "role_permissions"
  ADD CONSTRAINT "role_permissions_permissionId_fkey"
  FOREIGN KEY ("permissionId") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "users"
  ADD CONSTRAINT "users_roleId_fkey"
  FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ─── Seed: Permissions ────────────────────────────────────────────────────────
INSERT INTO "permissions" ("id", "key", "label", "group") VALUES
  ('10000000-0000-0000-0000-000000000001', 'employees:manage',         'Manage Employees',            'Employees'),
  ('10000000-0000-0000-0000-000000000002', 'attendance:view_own',      'View Own Attendance',         'Attendance'),
  ('10000000-0000-0000-0000-000000000003', 'attendance:view_team',     'View Team Attendance',        'Attendance'),
  ('10000000-0000-0000-0000-000000000004', 'attendance:view_all',      'View All Attendance',         'Attendance'),
  ('10000000-0000-0000-0000-000000000005', 'attendance:approve_team',  'Approve Team Attendance',     'Attendance'),
  ('10000000-0000-0000-0000-000000000006', 'attendance:approve_all',   'Approve All Attendance',      'Attendance'),
  ('10000000-0000-0000-0000-000000000007', 'leave:view_own',           'View Own Leave',              'Leave'),
  ('10000000-0000-0000-0000-000000000008', 'leave:view_team',          'View Team Leave',             'Leave'),
  ('10000000-0000-0000-0000-000000000009', 'leave:view_all',           'View All Leave',              'Leave'),
  ('10000000-0000-0000-0000-000000000010', 'leave:approve_team',       'Approve Team Leave',          'Leave'),
  ('10000000-0000-0000-0000-000000000011', 'leave:approve_all',        'Approve All Leave',           'Leave'),
  ('10000000-0000-0000-0000-000000000012', 'payroll:view_own',         'View Own Payroll',            'Payroll'),
  ('10000000-0000-0000-0000-000000000013', 'payroll:view_team',        'View Team Payroll',           'Payroll'),
  ('10000000-0000-0000-0000-000000000014', 'payroll:view_all',         'View All Payroll',            'Payroll'),
  ('10000000-0000-0000-0000-000000000015', 'payroll:manage',           'Manage Payroll',              'Payroll'),
  ('10000000-0000-0000-0000-000000000016', 'jobs:manage',              'Manage Jobs & Recruitment',   'Jobs'),
  ('10000000-0000-0000-0000-000000000017', 'settings:manage',          'Manage Settings',             'Settings'),
  ('10000000-0000-0000-0000-000000000018', 'projects:view',            'View Projects',               'Projects'),
  ('10000000-0000-0000-0000-000000000019', 'projects:manage',          'Manage Projects',             'Projects'),
  ('10000000-0000-0000-0000-000000000020', 'assets:view',              'View Assets',                 'Assets'),
  ('10000000-0000-0000-0000-000000000021', 'assets:manage',            'Manage Assets',               'Assets'),
  ('10000000-0000-0000-0000-000000000022', 'team:view',                'View Team',                   'Team'),
  ('10000000-0000-0000-0000-000000000023', 'roles:manage',             'Manage Roles & Permissions',  'Roles')
ON CONFLICT ("key") DO NOTHING;

-- ─── Seed: Default Roles ──────────────────────────────────────────────────────
INSERT INTO "roles" ("id", "name", "label", "isSystem", "updatedAt") VALUES
  ('20000000-0000-0000-0000-000000000001', 'ADMIN',    'Admin',    true, NOW()),
  ('20000000-0000-0000-0000-000000000002', 'HR',       'HR',       true, NOW()),
  ('20000000-0000-0000-0000-000000000003', 'MANAGER',  'Manager',  true, NOW()),
  ('20000000-0000-0000-0000-000000000004', 'EMPLOYEE', 'Employee', true, NOW())
ON CONFLICT ("name") DO NOTHING;

-- ─── Seed: Role → Permission assignments ─────────────────────────────────────

-- ADMIN: all permissions
INSERT INTO "role_permissions" ("roleId", "permissionId")
SELECT '20000000-0000-0000-0000-000000000001', id FROM "permissions"
ON CONFLICT DO NOTHING;

-- HR
INSERT INTO "role_permissions" ("roleId", "permissionId") VALUES
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001'), -- employees:manage
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002'), -- attendance:view_own
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000004'), -- attendance:view_all
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000006'), -- attendance:approve_all
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000007'), -- leave:view_own
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000009'), -- leave:view_all
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000011'), -- leave:approve_all
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000012'), -- payroll:view_own
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000014'), -- payroll:view_all
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000015'), -- payroll:manage
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000016'), -- jobs:manage
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000018'), -- projects:view
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000021'), -- assets:manage
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000022')  -- team:view
ON CONFLICT DO NOTHING;

-- MANAGER
INSERT INTO "role_permissions" ("roleId", "permissionId") VALUES
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002'), -- attendance:view_own
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003'), -- attendance:view_team
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000005'), -- attendance:approve_team
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000007'), -- leave:view_own
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000008'), -- leave:view_team
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000010'), -- leave:approve_team
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000012'), -- payroll:view_own
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000013'), -- payroll:view_team
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000019'), -- projects:manage
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000020'), -- assets:view
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000022')  -- team:view
ON CONFLICT DO NOTHING;

-- EMPLOYEE
INSERT INTO "role_permissions" ("roleId", "permissionId") VALUES
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000002'), -- attendance:view_own
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000007'), -- leave:view_own
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000012'), -- payroll:view_own
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000018'), -- projects:view
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000020')  -- assets:view
ON CONFLICT DO NOTHING;
