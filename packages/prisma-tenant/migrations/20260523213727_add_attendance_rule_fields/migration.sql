-- AlterTable
ALTER TABLE "attendance_rules" ADD COLUMN     "autoCheckOutEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "autoCheckOutTime" TEXT,
ADD COLUMN     "halfDayThresholdMinutes" INTEGER NOT NULL DEFAULT 240,
ADD COLUMN     "lateThresholdMinutes" INTEGER NOT NULL DEFAULT 15;
