-- CreateEnum
CREATE TYPE "JobType" AS ENUM ('ONSITE', 'REMOTE', 'HYBRID');

-- AlterTable
ALTER TABLE "Employee"
  ADD COLUMN "jobType" "JobType",
  ADD COLUMN "city" TEXT,
  ADD COLUMN "country" TEXT,
  ADD COLUMN "probationEndDate" DATE,
  ADD COLUMN "contractEndDate" DATE,
  ADD COLUMN "biometricId" TEXT;
