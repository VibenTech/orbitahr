/*
  Warnings:

  - Made the column `phone` on table `Employee` required.
  - Made the column `departmentId` on table `Employee` required.
  - Made the column `location` on table `Employee` required.
  - Made the column `salary` on table `Employee` required.

  Data migration:
  - Backfills existing NULL `phone`/`location`/`salary` to empty/zero.
  - Backfills existing NULL `departmentId` to the employee's oldest workspace
    department, creating a "General" department first for any workspace that
    has none. Runs before the NOT NULL constraints so this migration is safe
    to apply to any tenant database, not just ones with no legacy NULLs.
*/

-- Backfill scalar fields
UPDATE "Employee" SET "phone" = '' WHERE "phone" IS NULL;
UPDATE "Employee" SET "location" = '' WHERE "location" IS NULL;
UPDATE "Employee" SET "salary" = 0 WHERE "salary" IS NULL;

-- Ensure every workspace with an orphaned employee has a department to backfill into
INSERT INTO "Department" ("id", "workspaceId", "name", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, w."id", 'General', now(), now()
FROM "Workspace" w
WHERE EXISTS (SELECT 1 FROM "Employee" e WHERE e."workspaceId" = w."id" AND e."departmentId" IS NULL)
  AND NOT EXISTS (SELECT 1 FROM "Department" d WHERE d."workspaceId" = w."id");

-- Backfill orphaned employees to their workspace's oldest department
UPDATE "Employee" e
SET "departmentId" = (
  SELECT d."id" FROM "Department" d
  WHERE d."workspaceId" = e."workspaceId"
  ORDER BY d."createdAt" ASC
  LIMIT 1
)
WHERE e."departmentId" IS NULL;

-- DropForeignKey (departmentId can no longer SET NULL on department delete)
ALTER TABLE "Employee" DROP CONSTRAINT "Employee_departmentId_fkey";

-- AlterTable
ALTER TABLE "Employee" ALTER COLUMN "phone" SET NOT NULL,
ALTER COLUMN "departmentId" SET NOT NULL,
ALTER COLUMN "location" SET NOT NULL,
ALTER COLUMN "salary" SET NOT NULL;

-- AddForeignKey
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
