-- People Manager could approve its team's leave/expenses/overtime but had no
-- `create` grant on those modules, so a manager could not request their own
-- leave or file their own expense. Give the system role self-service create at
-- OWN scope, matching the updated default seed (rbacSeed.ts).
-- Idempotent: rows that already exist (e.g. a tenant customised the role) are
-- left untouched.
INSERT INTO "Permission" (
  "id", "roleId", "module", "action", "scope", "effect", "fieldMode", "fieldList", "createdAt", "updatedAt"
)
SELECT
  'pmss-' || substr(md5(role."id" || m.module), 1, 20),
  role."id",
  m.module::"RbacModule",
  'CREATE',
  'OWN',
  'ALLOW',
  'ALL',
  '[]'::jsonb,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "Role" AS role
CROSS JOIN (VALUES ('leave'), ('attendance'), ('expense'), ('document'), ('overtime'), ('leave-encashment')) AS m(module)
WHERE role."isSystem"
  AND role."name" = 'People Manager'
  AND role."deletedAt" IS NULL
ON CONFLICT ("roleId", "module", "action") DO NOTHING;
