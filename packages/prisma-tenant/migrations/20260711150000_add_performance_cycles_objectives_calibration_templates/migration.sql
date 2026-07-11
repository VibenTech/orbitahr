-- CreateEnum
CREATE TYPE "PerformanceCycleType" AS ENUM ('QUARTERLY', 'ANNUAL', 'MID_YEAR', 'CUSTOM');

-- CreateEnum
CREATE TYPE "PerformanceCycleStatus" AS ENUM ('DRAFT', 'ACTIVE', 'CLOSED');

-- CreateEnum
CREATE TYPE "PerformanceConfidence" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateEnum
CREATE TYPE "PerformanceObjectiveStatus" AS ENUM ('ON_TRACK', 'AT_RISK', 'OFF_TRACK', 'COMPLETED');

-- CreateEnum
CREATE TYPE "PerformanceBoxRating" AS ENUM ('LOW', 'CORE', 'HIGH');

-- DropIndex
DROP INDEX "PerformanceReview_employeeId_cycle_type_reviewerId_key";

-- DropIndex
DROP INDEX "PerformanceReview_workspaceId_cycle_idx";

-- AlterTable
ALTER TABLE "PerformanceReview" DROP COLUMN "cycle",
ADD COLUMN     "cycleId" TEXT NOT NULL,
ADD COLUMN     "templateId" TEXT;

-- CreateTable
CREATE TABLE "PerformanceCycle" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "PerformanceCycleType" NOT NULL DEFAULT 'QUARTERLY',
    "status" "PerformanceCycleStatus" NOT NULL DEFAULT 'DRAFT',
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "PerformanceCycle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PerformanceReviewTemplate" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "type" "ReviewType" NOT NULL DEFAULT 'MANAGER',
    "questions" JSONB NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "PerformanceReviewTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PerformanceObjective" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "cycleId" TEXT,
    "title" TEXT NOT NULL,
    "confidence" "PerformanceConfidence" NOT NULL DEFAULT 'MEDIUM',
    "status" "PerformanceObjectiveStatus" NOT NULL DEFAULT 'ON_TRACK',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "PerformanceObjective_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PerformanceKeyResult" (
    "id" TEXT NOT NULL,
    "objectiveId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "targetValue" DECIMAL(12,2) NOT NULL,
    "currentValue" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "unit" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PerformanceKeyResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PerformanceCalibrationEntry" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "cycleId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "performanceRating" "PerformanceBoxRating" NOT NULL DEFAULT 'CORE',
    "potentialRating" "PerformanceBoxRating" NOT NULL DEFAULT 'CORE',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PerformanceCalibrationEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PerformanceCycle_workspaceId_status_idx" ON "PerformanceCycle"("workspaceId", "status");

-- CreateIndex
CREATE INDEX "PerformanceReviewTemplate_workspaceId_idx" ON "PerformanceReviewTemplate"("workspaceId");

-- CreateIndex
CREATE INDEX "PerformanceObjective_workspaceId_idx" ON "PerformanceObjective"("workspaceId");

-- CreateIndex
CREATE INDEX "PerformanceObjective_ownerId_idx" ON "PerformanceObjective"("ownerId");

-- CreateIndex
CREATE INDEX "PerformanceObjective_cycleId_idx" ON "PerformanceObjective"("cycleId");

-- CreateIndex
CREATE INDEX "PerformanceKeyResult_objectiveId_idx" ON "PerformanceKeyResult"("objectiveId");

-- CreateIndex
CREATE INDEX "PerformanceCalibrationEntry_workspaceId_cycleId_idx" ON "PerformanceCalibrationEntry"("workspaceId", "cycleId");

-- CreateIndex
CREATE UNIQUE INDEX "PerformanceCalibrationEntry_cycleId_employeeId_key" ON "PerformanceCalibrationEntry"("cycleId", "employeeId");

-- CreateIndex
CREATE INDEX "PerformanceReview_workspaceId_cycleId_idx" ON "PerformanceReview"("workspaceId", "cycleId");

-- CreateIndex
CREATE UNIQUE INDEX "PerformanceReview_employeeId_cycleId_type_reviewerId_key" ON "PerformanceReview"("employeeId", "cycleId", "type", "reviewerId");

-- AddForeignKey
ALTER TABLE "PerformanceCycle" ADD CONSTRAINT "PerformanceCycle_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceReviewTemplate" ADD CONSTRAINT "PerformanceReviewTemplate_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceReview" ADD CONSTRAINT "PerformanceReview_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "PerformanceCycle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceReview" ADD CONSTRAINT "PerformanceReview_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "PerformanceReviewTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceObjective" ADD CONSTRAINT "PerformanceObjective_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceObjective" ADD CONSTRAINT "PerformanceObjective_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceObjective" ADD CONSTRAINT "PerformanceObjective_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "PerformanceCycle"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceKeyResult" ADD CONSTRAINT "PerformanceKeyResult_objectiveId_fkey" FOREIGN KEY ("objectiveId") REFERENCES "PerformanceObjective"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceCalibrationEntry" ADD CONSTRAINT "PerformanceCalibrationEntry_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceCalibrationEntry" ADD CONSTRAINT "PerformanceCalibrationEntry_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "PerformanceCycle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceCalibrationEntry" ADD CONSTRAINT "PerformanceCalibrationEntry_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

