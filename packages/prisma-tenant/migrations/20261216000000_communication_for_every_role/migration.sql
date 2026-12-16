-- Everyone can chat with the people in their workspace: every role, including
-- custom ones, may read and send messages. `edit` and `delete` stay with the
-- roles that already have them, because they reach into other people's channels.
-- Idempotent: rules a role already has are left untouched.
INSERT INTO "Permission" (
  "id", "roleId", "module", "action", "scope", "effect", "fieldMode", "fieldList", "createdAt", "updatedAt"
)
SELECT
  'comm-' || substr(md5(role."id" || a.action), 1, 20),
  role."id",
  'communication',
  a.action::"PermissionAction",
  'WORKSPACE',
  'ALLOW',
  'ALL',
  '[]'::jsonb,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "Role" AS role
CROSS JOIN (VALUES ('VIEW'), ('CREATE')) AS a(action)
WHERE role."deletedAt" IS NULL
ON CONFLICT ("roleId", "module", "action") DO NOTHING;
