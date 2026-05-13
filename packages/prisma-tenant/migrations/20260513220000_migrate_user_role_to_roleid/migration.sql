-- ─── Phase 2: Backfill users.roleId from users.role ──────────────────────────
-- Sets roleId for every existing user by matching their UserRole enum value
-- to the seeded role name, then makes the column required.

UPDATE "users"
SET "roleId" = r.id
FROM "roles" r
WHERE "users"."role"::text = r."name"
  AND "users"."roleId" IS NULL;

-- Any users that somehow didn't match get the EMPLOYEE role as fallback
UPDATE "users"
SET "roleId" = '20000000-0000-0000-0000-000000000004'
WHERE "roleId" IS NULL;

ALTER TABLE "users" ALTER COLUMN "roleId" SET NOT NULL;
