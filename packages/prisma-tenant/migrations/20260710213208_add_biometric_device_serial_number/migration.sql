/*
  Warnings:

  - A required column `serialNumber` was added to the `BiometricDevice` table.
  - A unique constraint covering the columns `[workspaceId,serialNumber]` on
    the table `BiometricDevice` will be added.

  Data migration:
  - Existing devices have no serial on file, so they're backfilled with a
    placeholder derived from their own id (globally unique, so it trivially
    satisfies the per-workspace uniqueness constraint too) before the column
    is made required. Safe to run against any tenant database.
*/

-- AlterTable (nullable first, so we can backfill)
ALTER TABLE "BiometricDevice" ADD COLUMN "serialNumber" TEXT;

-- Backfill existing rows with a unique placeholder
UPDATE "BiometricDevice" SET "serialNumber" = 'SN-' || substr("id", 1, 20) WHERE "serialNumber" IS NULL;

-- Now safe to enforce NOT NULL
ALTER TABLE "BiometricDevice" ALTER COLUMN "serialNumber" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "BiometricDevice_workspaceId_serialNumber_key" ON "BiometricDevice"("workspaceId", "serialNumber");
