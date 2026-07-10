-- Extend AttendancePolicy with the full clock-in rules surface: flexible timings,
-- a global access window, work-schedule/day toggles, break & overtime settings,
-- office geofence coordinates, and notification/automation flags. All columns are
-- additive with defaults, so this is safe to run against every existing tenant DB.

-- AlterTable
ALTER TABLE "AttendancePolicy"
  ADD COLUMN "flexibleTimings" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "accessWindowStart" TEXT,
  ADD COLUMN "accessWindowEnd" TEXT,
  ADD COLUMN "autoAbsentHours" DECIMAL(4,2),
  ADD COLUMN "workingDays" TEXT NOT NULL DEFAULT 'mon,tue,wed,thu,fri',
  ADD COLUMN "allowWeekendWork" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "allowHolidayWork" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "remoteWorkAllowed" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "standardBreakMinutes" INTEGER NOT NULL DEFAULT 60,
  ADD COLUMN "overtimeTriggerHours" DECIMAL(4,2) NOT NULL DEFAULT 8,
  ADD COLUMN "overtimeMultiplier" DECIMAL(4,2) NOT NULL DEFAULT 1.5,
  ADD COLUMN "officeLatitude" DOUBLE PRECISION,
  ADD COLUMN "officeLongitude" DOUBLE PRECISION,
  ADD COLUMN "lateNotifications" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "overtimeAlerts" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "autoCheckoutEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "autoCheckoutTime" TEXT;
