-- Add standard workday times to AttendancePolicy so the attendance engine has a
-- coherent fallback shift (used for lateness / early-leave derivation) when an
-- employee has no ScheduleAssignment. Both columns are additive with defaults,
-- so this is safe to run against every existing tenant DB.

-- AlterTable
ALTER TABLE "AttendancePolicy" ADD COLUMN "standardCheckIn" TEXT NOT NULL DEFAULT '09:00';
ALTER TABLE "AttendancePolicy" ADD COLUMN "standardCheckOut" TEXT NOT NULL DEFAULT '17:00';
