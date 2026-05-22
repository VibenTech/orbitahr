-- CreateEnum
CREATE TYPE "InterviewRecommendation" AS ENUM (
  'STRONG_HIRE',
  'HIRE',
  'NEUTRAL',
  'NO_HIRE',
  'STRONG_NO_HIRE'
);

-- AlterTable
ALTER TABLE "interviews"
  ADD COLUMN "round" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "recommendation" "InterviewRecommendation",
  ADD COLUMN "scorecard" JSONB NOT NULL DEFAULT '[]';

-- CreateIndex
CREATE INDEX "interviews_applicationId_round_idx" ON "interviews"("applicationId", "round");
