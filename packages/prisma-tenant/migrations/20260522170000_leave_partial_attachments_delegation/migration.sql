-- Migration: 20260522170000_leave_partial_attachments_delegation
-- Adds: sub-day leave (portions + hourly), attachments, cancellation timestamp,
-- finer balance precision, and a manager approval-delegation table.

-- Widen day precision to support quarter-day (0.25) and hourly fractions.
ALTER TABLE "leave_requests"
  ALTER COLUMN "daysRequested" TYPE DECIMAL(5, 2) USING "daysRequested"::DECIMAL(5, 2);

ALTER TABLE "employee_leave_balances"
  ALTER COLUMN "totalDays" TYPE DECIMAL(6, 2) USING "totalDays"::DECIMAL(6, 2);
ALTER TABLE "employee_leave_balances"
  ALTER COLUMN "usedDays" TYPE DECIMAL(6, 2) USING "usedDays"::DECIMAL(6, 2);
ALTER TABLE "employee_leave_balances"
  ALTER COLUMN "remainingDays" TYPE DECIMAL(6, 2) USING "remainingDays"::DECIMAL(6, 2);

-- Sub-day leave + attachments + cancellation timestamp on leave requests.
ALTER TABLE "leave_requests" ADD COLUMN IF NOT EXISTS "unit" TEXT NOT NULL DEFAULT 'DAY';
ALTER TABLE "leave_requests" ADD COLUMN IF NOT EXISTS "dayPortion" DECIMAL(3, 2);
ALTER TABLE "leave_requests" ADD COLUMN IF NOT EXISTS "hours" DECIMAL(5, 2);
ALTER TABLE "leave_requests" ADD COLUMN IF NOT EXISTS "attachmentUrl" TEXT;
ALTER TABLE "leave_requests" ADD COLUMN IF NOT EXISTS "attachmentName" TEXT;
ALTER TABLE "leave_requests" ADD COLUMN IF NOT EXISTS "cancelledAt" TIMESTAMP(3);

-- Manager approval-delegation (out-of-office acting approver).
CREATE TABLE IF NOT EXISTS "leave_approval_delegations" (
    "id" TEXT NOT NULL,
    "managerId" TEXT NOT NULL,
    "delegateId" TEXT NOT NULL,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "leave_approval_delegations_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "leave_approval_delegations_managerId_idx" ON "leave_approval_delegations"("managerId");
CREATE INDEX IF NOT EXISTS "leave_approval_delegations_delegateId_idx" ON "leave_approval_delegations"("delegateId");

DO $$ BEGIN
    ALTER TABLE "leave_approval_delegations"
      ADD CONSTRAINT "leave_approval_delegations_managerId_fkey"
      FOREIGN KEY ("managerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "leave_approval_delegations"
      ADD CONSTRAINT "leave_approval_delegations_delegateId_fkey"
      FOREIGN KEY ("delegateId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
