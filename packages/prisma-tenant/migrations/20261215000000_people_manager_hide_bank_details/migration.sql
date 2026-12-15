-- People Managers could read their direct reports' bank account details on the
-- employee record and on payslips. Hide them by default, matching the updated
-- seed (rbacSeed.ts). A manager's own bank details stay visible to them.
-- Only grants with no field rule are changed, so customised roles are untouched.
UPDATE "Permission" AS permission
SET
  "fieldMode" = 'EXCLUDE',
  "fieldList" = CASE permission."module"::text
    WHEN 'employee' THEN '["bank_details"]'::jsonb
    ELSE '["bank_account"]'::jsonb
  END,
  "updatedAt" = CURRENT_TIMESTAMP
FROM "Role" AS role
WHERE role."id" = permission."roleId"
  AND role."isSystem"
  AND role."name" = 'People Manager'
  AND role."deletedAt" IS NULL
  AND permission."module"::text IN ('employee', 'payroll')
  AND permission."action" = 'VIEW'
  AND permission."fieldMode" = 'ALL';
