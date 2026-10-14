-- Give existing workspace owners the same minimal employee profile that new
-- tenant provisioning creates. This migration is intentionally idempotent:
-- deterministic ids, conflict-safe inserts, and link-only updates let it be
-- replayed without duplicating departments, employees, or assignments.

-- A manually-created employee with the owner's email is the most accurate
-- profile to use. Link it before creating a bootstrap profile.
UPDATE "Employee" AS employee
SET
  "userId" = COALESCE(employee."userId", membership."userId"),
  "membershipId" = COALESCE(employee."membershipId", membership."id"),
  "updatedAt" = CURRENT_TIMESTAMP
FROM "WorkspaceMembership" AS membership
WHERE employee."workspaceId" = membership."workspaceId"
  AND lower(employee."email") = lower((SELECT "email" FROM "User" WHERE "id" = membership."userId"))
  AND (employee."userId" IS NULL OR employee."userId" = membership."userId")
  AND (employee."membershipId" IS NULL OR employee."membershipId" = membership."id")
  AND (employee."userId" IS NULL OR employee."membershipId" IS NULL)
  AND membership."status" = 'ACTIVE'
  AND membership."deletedAt" IS NULL
  AND employee."deletedAt" IS NULL
  AND EXISTS (
    SELECT 1
    FROM "RoleAssignment" AS assignment
    JOIN "Role" AS role ON role."id" = assignment."roleId"
    WHERE assignment."userId" = membership."userId"
      AND role."name" = 'Super Admin'
      AND role."kind" = 'ORGANIZATION'
      AND role."deletedAt" IS NULL
  )
  AND NOT EXISTS (
    SELECT 1 FROM "Employee" AS linked
    WHERE linked."id" <> employee."id"
      AND linked."workspaceId" = membership."workspaceId"
      AND linked."userId" = membership."userId"
  )
  AND NOT EXISTS (
    SELECT 1 FROM "Employee" AS linked
    WHERE linked."id" <> employee."id"
      AND linked."membershipId" = membership."id"
  );

-- Employee.departmentId is mandatory, so reserve an honest bootstrap
-- department for owner profiles in each affected workspace.
INSERT INTO "Department" (
  "id", "workspaceId", "name", "description", "createdAt", "updatedAt"
)
SELECT DISTINCT
  'owner-dept-' || substr(md5(membership."workspaceId"), 1, 20),
  membership."workspaceId",
  'Workspace Owners',
  'Bootstrap department for workspace owners',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "WorkspaceMembership" AS membership
WHERE membership."status" = 'ACTIVE'
  AND membership."deletedAt" IS NULL
  AND EXISTS (
    SELECT 1
    FROM "RoleAssignment" AS assignment
    JOIN "Role" AS role ON role."id" = assignment."roleId"
    WHERE assignment."userId" = membership."userId"
      AND role."name" = 'Super Admin'
      AND role."kind" = 'ORGANIZATION'
      AND role."deletedAt" IS NULL
  )
  AND NOT EXISTS (
    SELECT 1 FROM "Employee" AS employee
    WHERE employee."workspaceId" = membership."workspaceId"
      AND employee."userId" = membership."userId"
      AND employee."deletedAt" IS NULL
  )
ON CONFLICT ("workspaceId", "name") DO NOTHING;

-- Create only profiles that still have no linked employee. Unknown required
-- contact/location values are explicit placeholders rather than fabricated
-- personal data; owners can replace them in their profile.
INSERT INTO "Employee" (
  "id", "workspaceId", "userId", "membershipId", "employeeNumber",
  "firstName", "lastName", "email", "phone", "departmentId", "jobTitle",
  "employmentType", "status", "workingHours", "location", "startDate",
  "salary", "createdAt", "updatedAt"
)
SELECT
  'owner-employee-' || substr(md5(membership."workspaceId" || ':' || membership."userId"), 1, 20),
  membership."workspaceId",
  membership."userId",
  membership."id",
  'OWNER-' || upper(substr(md5(membership."workspaceId" || ':' || membership."userId"), 1, 8)),
  COALESCE(NULLIF(split_part(COALESCE(owner_user."name", ''), ' ', 1), ''), 'Workspace'),
  CASE
    WHEN position(' ' in trim(COALESCE(owner_user."name", ''))) > 0
      THEN substring(trim(owner_user."name") from position(' ' in trim(owner_user."name")) + 1)
    ELSE 'Owner'
  END,
  owner_user."email",
  'Not provided',
  department."id",
  'Workspace Owner',
  'FULL_TIME',
  'ACTIVE',
  40,
  'Not provided',
  membership."joinedAt"::date,
  NULL,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "WorkspaceMembership" AS membership
JOIN "User" AS owner_user ON owner_user."id" = membership."userId"
JOIN "Department" AS department
  ON department."workspaceId" = membership."workspaceId"
 AND department."name" = 'Workspace Owners'
 AND department."deletedAt" IS NULL
WHERE membership."status" = 'ACTIVE'
  AND membership."deletedAt" IS NULL
  AND owner_user."status" = 'ACTIVE'
  AND owner_user."deletedAt" IS NULL
  AND EXISTS (
    SELECT 1
    FROM "RoleAssignment" AS assignment
    JOIN "Role" AS role ON role."id" = assignment."roleId"
    WHERE assignment."userId" = membership."userId"
      AND role."name" = 'Super Admin'
      AND role."kind" = 'ORGANIZATION'
      AND role."deletedAt" IS NULL
  )
  AND NOT EXISTS (
    SELECT 1 FROM "Employee" AS employee
    WHERE employee."workspaceId" = membership."workspaceId"
      AND employee."deletedAt" IS NULL
      AND (
        employee."userId" = membership."userId"
        OR employee."membershipId" = membership."id"
        OR lower(employee."email") = lower(owner_user."email")
      )
  )
ON CONFLICT DO NOTHING;

-- Preserve the effective-dated assignment invariant used by employee records.
INSERT INTO "EmployeeAssignment" (
  "id", "employeeId", "departmentId", "jobTitle", "employmentType",
  "effectiveFrom", "reason", "createdAt"
)
SELECT
  'owner-assignment-' || substr(md5(employee."id"), 1, 20),
  employee."id",
  employee."departmentId",
  employee."jobTitle",
  employee."employmentType",
  employee."startDate",
  'Workspace owner employee backfill',
  CURRENT_TIMESTAMP
FROM "Employee" AS employee
WHERE employee."userId" IS NOT NULL
  AND employee."membershipId" IS NOT NULL
  AND EXISTS (
    SELECT 1
    FROM "RoleAssignment" AS assignment
    JOIN "Role" AS role ON role."id" = assignment."roleId"
    WHERE assignment."userId" = employee."userId"
      AND role."name" = 'Super Admin'
      AND role."kind" = 'ORGANIZATION'
      AND role."deletedAt" IS NULL
  )
  AND NOT EXISTS (
    SELECT 1 FROM "EmployeeAssignment" AS current_assignment
    WHERE current_assignment."employeeId" = employee."id"
      AND current_assignment."effectiveTo" IS NULL
  )
ON CONFLICT DO NOTHING;
