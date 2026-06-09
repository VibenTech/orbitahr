-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "BenefitType" ADD VALUE 'HSA';
ALTER TYPE "BenefitType" ADD VALUE 'FSA';
ALTER TYPE "BenefitType" ADD VALUE 'RETIREMENT_401K';
ALTER TYPE "BenefitType" ADD VALUE 'COBRA';

-- AlterTable
ALTER TABLE "benefit_enrollments" ADD COLUMN     "contribution_amount" DECIMAL(10,2),
ADD COLUMN     "coverage_level" TEXT,
ADD COLUMN     "end_date" TIMESTAMP(3),
ADD COLUMN     "metadata" JSONB,
ADD COLUMN     "start_date" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "benefit_plans" ADD COLUMN     "carrier" TEXT,
ADD COLUMN     "coinsurance" DOUBLE PRECISION,
ADD COLUMN     "copay" DECIMAL(10,2),
ADD COLUMN     "coverageDetails" JSONB,
ADD COLUMN     "deductible" DECIMAL(10,2),
ADD COLUMN     "employeeCost" DECIMAL(10,2),
ADD COLUMN     "employerContribution" DECIMAL(10,2),
ADD COLUMN     "outOfPocketMax" DECIMAL(10,2);

-- CreateTable
CREATE TABLE "open_enrollment_periods" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "start_date" TIMESTAMP(3) NOT NULL,
    "end_date" TIMESTAMP(3) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "open_enrollment_periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cobra_records" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "premium" DECIMAL(10,2) NOT NULL,
    "coverage_start" TIMESTAMP(3),
    "coverage_end" TIMESTAMP(3),
    "notice_sent_at" TIMESTAMP(3),
    "elected_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cobra_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "aca_reports" (
    "id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "submitted_at" TIMESTAMP(3),
    "form_data" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "aca_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "carrier_integrations" (
    "id" TEXT NOT NULL,
    "carrier_name" TEXT NOT NULL,
    "plan_type" "BenefitType" NOT NULL,
    "api_key" TEXT,
    "sync_interval" TEXT NOT NULL DEFAULT 'DAILY',
    "last_sync_at" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "carrier_integrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "carrier_sync_logs" (
    "id" TEXT NOT NULL,
    "integration_id" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "records_synced" INTEGER NOT NULL DEFAULT 0,
    "error_message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "carrier_sync_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "aca_reports_year_key" ON "aca_reports"("year");

-- AddForeignKey
ALTER TABLE "carrier_sync_logs" ADD CONSTRAINT "carrier_sync_logs_integration_id_fkey" FOREIGN KEY ("integration_id") REFERENCES "carrier_integrations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
