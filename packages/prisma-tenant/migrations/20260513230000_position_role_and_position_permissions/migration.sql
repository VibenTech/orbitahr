-- ─── Phase 3: Position → Role FK + PositionPermission join table ──────────────
-- 1. Links each position to a role (access-control grouping).
-- 2. Replaces Position.permissions String[] with a proper join table.
-- 3. Migrates any existing permission keys to the new table.
-- 4. Drops the old String[] column.

-- Add roleId FK to positions
ALTER TABLE "positions" ADD COLUMN "roleId" TEXT;
ALTER TABLE "positions"
  ADD CONSTRAINT "positions_roleId_fkey"
  FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Create position_permissions join table
CREATE TABLE "position_permissions" (
  "positionId"   TEXT NOT NULL,
  "permissionId" TEXT NOT NULL,
  CONSTRAINT "position_permissions_pkey" PRIMARY KEY ("positionId", "permissionId")
);
ALTER TABLE "position_permissions"
  ADD CONSTRAINT "position_permissions_positionId_fkey"
  FOREIGN KEY ("positionId") REFERENCES "positions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "position_permissions"
  ADD CONSTRAINT "position_permissions_permissionId_fkey"
  FOREIGN KEY ("permissionId") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Migrate existing Position.permissions String[] → position_permissions
-- Only inserts rows where the string key exists in the permissions table
INSERT INTO "position_permissions" ("positionId", "permissionId")
SELECT p.id, perm.id
FROM "positions" p
CROSS JOIN LATERAL unnest(p."permissions") AS perm_key
JOIN "permissions" perm ON perm.key = perm_key
WHERE array_length(p."permissions", 1) > 0
ON CONFLICT DO NOTHING;

-- Drop the old String[] column
ALTER TABLE "positions" DROP COLUMN "permissions";
