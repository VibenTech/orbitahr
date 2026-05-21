-- AlterTable
ALTER TABLE "Tenant" ADD COLUMN IF NOT EXISTS "logoUrl" TEXT;

-- DropForeignKey
ALTER TABLE "DemoRequest" DROP CONSTRAINT IF EXISTS "DemoRequest_convertedTenantId_fkey";

-- Clean up orphan convertedTenantId references in DemoRequest to prevent foreign key violations
UPDATE "DemoRequest"
SET "convertedTenantId" = NULL
WHERE "convertedTenantId" IS NOT NULL
  AND "convertedTenantId" NOT IN (SELECT "id" FROM "Tenant");

-- AddForeignKey
ALTER TABLE "DemoRequest" ADD CONSTRAINT "DemoRequest_convertedTenantId_fkey" FOREIGN KEY ("convertedTenantId") REFERENCES "Tenant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
