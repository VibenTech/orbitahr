-- Migration: 20260522160000_leave_fractional_days
-- Support half-day leave by allowing fractional day counts.
-- daysRequested and the leave balance columns become NUMERIC so 0.5-day leave
-- is stored and deducted accurately instead of being rejected/rounded by INT columns.

ALTER TABLE "leave_requests"
  ALTER COLUMN "daysRequested" TYPE DECIMAL(4, 1) USING "daysRequested"::DECIMAL(4, 1);

ALTER TABLE "employee_leave_balances"
  ALTER COLUMN "totalDays" TYPE DECIMAL(5, 1) USING "totalDays"::DECIMAL(5, 1);

ALTER TABLE "employee_leave_balances"
  ALTER COLUMN "usedDays" TYPE DECIMAL(5, 1) USING "usedDays"::DECIMAL(5, 1);

ALTER TABLE "employee_leave_balances"
  ALTER COLUMN "remainingDays" TYPE DECIMAL(5, 1) USING "remainingDays"::DECIMAL(5, 1);
