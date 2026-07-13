-- iClock / ZKTeco ADMS Push SDK support.
--
-- The device-auth middleware and route file already existed but referenced
-- columns and tables that were never created, so the integration was dead code.
-- This adds the storage it needs. Raw punches land in the existing PunchEvent
-- table (which already carries deviceId + rawLogId with a unique dedupe key).

-- CreateEnum
CREATE TYPE "DeviceCommandStatus" AS ENUM ('PENDING', 'SENT', 'ACKED', 'FAILED');

-- AlterTable
ALTER TABLE "BiometricDevice"
  ADD COLUMN "commKeyHash" TEXT,
  ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "lastSeen" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "BiometricDeviceLog" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT,
    "serialNumber" TEXT,
    "event" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "queryParams" JSONB,
    "rawBody" TEXT,
    "ipAddress" TEXT,
    "responseCode" INTEGER NOT NULL,
    "durationMs" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BiometricDeviceLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeviceCommand" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "cmdId" SERIAL NOT NULL,
    "command" TEXT NOT NULL,
    "status" "DeviceCommandStatus" NOT NULL DEFAULT 'PENDING',
    "returnCode" INTEGER,
    "sentAt" TIMESTAMP(3),
    "ackedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeviceCommand_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BiometricDeviceLog_deviceId_createdAt_idx" ON "BiometricDeviceLog"("deviceId", "createdAt");
CREATE INDEX "BiometricDeviceLog_createdAt_idx" ON "BiometricDeviceLog"("createdAt");
CREATE UNIQUE INDEX "DeviceCommand_cmdId_key" ON "DeviceCommand"("cmdId");
CREATE INDEX "DeviceCommand_deviceId_status_idx" ON "DeviceCommand"("deviceId", "status");
CREATE INDEX "DeviceCommand_workspaceId_idx" ON "DeviceCommand"("workspaceId");

-- AddForeignKey
ALTER TABLE "BiometricDeviceLog" ADD CONSTRAINT "BiometricDeviceLog_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "BiometricDevice"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DeviceCommand" ADD CONSTRAINT "DeviceCommand_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeviceCommand" ADD CONSTRAINT "DeviceCommand_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "BiometricDevice"("id") ON DELETE CASCADE ON UPDATE CASCADE;
