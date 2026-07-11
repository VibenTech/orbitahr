-- AlterTable WellnessProgram: add endDate and isActive
ALTER TABLE "WellnessProgram"
  ADD COLUMN "endDate" DATE,
  ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable WellnessParticipation: add participationStatus and lastActivity
ALTER TABLE "WellnessParticipation"
  ADD COLUMN "participationStatus" TEXT NOT NULL DEFAULT 'ENROLLED',
  ADD COLUMN "lastActivity" TIMESTAMP(3) DEFAULT NOW();
