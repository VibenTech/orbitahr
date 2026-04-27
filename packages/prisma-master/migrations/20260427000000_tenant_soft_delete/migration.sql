-- AlterTable: make unique infra fields nullable to allow soft-delete without constraint conflicts
ALTER TABLE "Tenant" ALTER COLUMN "subdomain" DROP NOT NULL;
ALTER TABLE "Tenant" ALTER COLUMN "dbName" DROP NOT NULL;
ALTER TABLE "Tenant" ALTER COLUMN "dbUser" DROP NOT NULL;
ALTER TABLE "Tenant" ALTER COLUMN "secretsPath" DROP NOT NULL;

-- AddColumn: soft-delete timestamp
ALTER TABLE "Tenant" ADD COLUMN "deletedAt" TIMESTAMP(3);
