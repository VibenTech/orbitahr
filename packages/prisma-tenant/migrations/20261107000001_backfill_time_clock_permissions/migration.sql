-- Self-service punching (check-in/out, breaks) moves from attendance:create to
-- the new time-clock:create grant. Backfill it so nobody who can clock in today
-- loses that ability. Idempotent: deterministic ids + ON CONFLICT DO NOTHING.
--
-- Super Admin is deliberately excluded — owners/super admins no longer get the
-- punch clock by default; they can enable it in Settings → Roles & Permissions.

-- 1. Every role that currently holds an ALLOW attendance:create grant.
INSERT INTO "Permission" (
  "id", "roleId", "module", "action", "scope", "effect", "fieldMode", "fieldList", "createdAt", "updatedAt"
)
SELECT
  'tc-' || substr(md5(perm."roleId"), 1, 22),
  perm."roleId",
  'time-clock',
  'CREATE',
  'OWN',
  'ALLOW',
  'ALL',
  '[]'::jsonb,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "Permission" AS perm
JOIN "Role" AS role ON role."id" = perm."roleId"
WHERE perm."module" = 'attendance'
  AND perm."action" = 'CREATE'
  AND perm."effect" = 'ALLOW'
  AND role."deletedAt" IS NULL
  AND NOT (role."isSystem" AND role."name" = 'Super Admin')
ON CONFLICT ("roleId", "module", "action") DO NOTHING;

-- 2. People Manager never had attendance:create, so managers couldn't punch at
--    all. They're employees too — grant it.
INSERT INTO "Permission" (
  "id", "roleId", "module", "action", "scope", "effect", "fieldMode", "fieldList", "createdAt", "updatedAt"
)
SELECT
  'tc-' || substr(md5(role."id"), 1, 22),
  role."id",
  'time-clock',
  'CREATE',
  'OWN',
  'ALLOW',
  'ALL',
  '[]'::jsonb,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "Role" AS role
WHERE role."isSystem"
  AND role."name" = 'People Manager'
  AND role."deletedAt" IS NULL
ON CONFLICT ("roleId", "module", "action") DO NOTHING;

-- 3. Position-level grants mirror role grants.
INSERT INTO "PositionPermission" (
  "id", "positionId", "module", "action", "scope", "effect", "fieldMode", "fieldList", "createdAt", "updatedAt"
)
SELECT
  'tcp-' || substr(md5(perm."positionId"), 1, 21),
  perm."positionId",
  'time-clock',
  'CREATE',
  'OWN',
  'ALLOW',
  'ALL',
  '[]'::jsonb,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "PositionPermission" AS perm
WHERE perm."module" = 'attendance'
  AND perm."action" = 'CREATE'
  AND perm."effect" = 'ALLOW'
ON CONFLICT ("positionId", "module", "action") DO NOTHING;
