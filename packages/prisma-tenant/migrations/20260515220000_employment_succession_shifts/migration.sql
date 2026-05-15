-- Employment type, succession planning, work shifts

DO $$ BEGIN
  CREATE TYPE "EmploymentType" AS ENUM ('FULL_TIME', 'PART_TIME', 'CONTRACTOR', 'INTERN');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE "SuccessionReadiness" AS ENUM ('READY_NOW', 'READY_WITHIN_1_YEAR', 'READY_WITHIN_2_YEARS', 'DEVELOPING');
EXCEPTION WHEN duplicate_object THEN null; END $$;

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "employmentType" "EmploymentType" NOT NULL DEFAULT 'FULL_TIME';

CREATE TABLE IF NOT EXISTS "succession_candidates" (
    "id" TEXT NOT NULL,
    "positionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "readiness" "SuccessionReadiness" NOT NULL DEFAULT 'DEVELOPING',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "succession_candidates_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "succession_candidates_positionId_userId_key" ON "succession_candidates"("positionId", "userId");
CREATE INDEX IF NOT EXISTS "succession_candidates_positionId_idx" ON "succession_candidates"("positionId");

ALTER TABLE "succession_candidates" ADD CONSTRAINT "succession_candidates_positionId_fkey"
    FOREIGN KEY ("positionId") REFERENCES "positions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "succession_candidates" ADD CONSTRAINT "succession_candidates_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "work_shifts" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "workDate" DATE NOT NULL,
    "label" TEXT,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "work_shifts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "work_shifts_userId_workDate_key" ON "work_shifts"("userId", "workDate");
CREATE INDEX IF NOT EXISTS "work_shifts_workDate_idx" ON "work_shifts"("workDate");

ALTER TABLE "work_shifts" ADD CONSTRAINT "work_shifts_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
