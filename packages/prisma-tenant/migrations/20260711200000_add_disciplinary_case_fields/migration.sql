-- CreateEnum
CREATE TYPE "DisciplinaryStatus" AS ENUM ('ACTIVE', 'RESOLVED', 'APPEALED', 'WITHDRAWN');

-- AlterTable: add new columns before changing the status type
ALTER TABLE "DisciplinaryCase"
  ADD COLUMN "actionDate" DATE,
  ADD COLUMN "issuedByEmployeeId" TEXT,
  ADD COLUMN "notes" TEXT,
  ADD COLUMN "resolvedAt" TIMESTAMP(3);

-- AlterTable: change status from CaseStatus to DisciplinaryStatus
-- No existing rows so safe to drop+add
ALTER TABLE "DisciplinaryCase"
  DROP COLUMN "status",
  ADD COLUMN "status" "DisciplinaryStatus" NOT NULL DEFAULT 'ACTIVE';

-- AddForeignKey for issuedByEmployeeId
ALTER TABLE "DisciplinaryCase"
  ADD CONSTRAINT "DisciplinaryCase_issuedByEmployeeId_fkey"
  FOREIGN KEY ("issuedByEmployeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX "DisciplinaryCase_issuedByEmployeeId_idx" ON "DisciplinaryCase"("issuedByEmployeeId");
