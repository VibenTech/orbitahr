-- CreateEnum
CREATE TYPE "AttendanceSource" AS ENUM ('MANUAL', 'BIOMETRIC', 'SYSTEM', 'IMPORT');

-- CreateEnum
CREATE TYPE "DeviceStatus" AS ENUM ('ONLINE', 'OFFLINE', 'SYNCING');

-- CreateEnum
CREATE TYPE "CommandStatus" AS ENUM ('PENDING', 'SENT', 'ACKNOWLEDGED', 'FAILED');

-- CreateEnum
CREATE TYPE "BiometricPunchState" AS ENUM ('CHECK_IN', 'CHECK_OUT', 'BREAK_OUT', 'BREAK_IN', 'OVERTIME_IN', 'OVERTIME_OUT', 'OTHER');

-- CreateEnum
CREATE TYPE "BiometricVerifyMode" AS ENUM ('PIN', 'FINGERPRINT', 'PASSWORD', 'BADGE', 'FACE', 'OTHER');

-- AlterTable
ALTER TABLE "attendance" ADD COLUMN     "source" "AttendanceSource" NOT NULL DEFAULT 'MANUAL';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "biometricId" TEXT;

-- CreateTable
CREATE TABLE "biometric_devices" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "serialNumber" TEXT NOT NULL,
    "model" TEXT NOT NULL DEFAULT 'ZKTeco SenseFace 2A',
    "location" TEXT,
    "commKeyHash" TEXT NOT NULL,
    "ipAddress" TEXT,
    "firmware" TEXT,
    "pushVersion" TEXT,
    "timezone" INTEGER NOT NULL DEFAULT 8,
    "lastSeen" TIMESTAMP(3),
    "status" "DeviceStatus" NOT NULL DEFAULT 'OFFLINE',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "biometric_devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_commands" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "command" TEXT NOT NULL,
    "params" JSONB,
    "status" "CommandStatus" NOT NULL DEFAULT 'PENDING',
    "sentAt" TIMESTAMP(3),
    "ackAt" TIMESTAMP(3),
    "retries" INTEGER NOT NULL DEFAULT 0,
    "result" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "device_commands_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "biometric_raw_attendance" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "employeeCode" TEXT NOT NULL,
    "userId" TEXT,
    "timestamp" TIMESTAMP(3) NOT NULL,
    "punchState" "BiometricPunchState" NOT NULL,
    "verifyMode" "BiometricVerifyMode" NOT NULL,
    "workCode" TEXT,
    "rawPayload" TEXT NOT NULL,
    "processed" BOOLEAN NOT NULL DEFAULT false,
    "attendanceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "biometric_raw_attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "biometric_device_logs" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT,
    "serialNumber" TEXT,
    "event" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "queryParams" JSONB,
    "rawBody" TEXT,
    "ipAddress" TEXT,
    "responseCode" INTEGER,
    "durationMs" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "biometric_device_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "biometric_devices_serialNumber_key" ON "biometric_devices"("serialNumber");

-- CreateIndex
CREATE INDEX "device_commands_deviceId_status_idx" ON "device_commands"("deviceId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "biometric_raw_attendance_attendanceId_key" ON "biometric_raw_attendance"("attendanceId");

-- CreateIndex
CREATE INDEX "biometric_raw_attendance_deviceId_idx" ON "biometric_raw_attendance"("deviceId");

-- CreateIndex
CREATE INDEX "biometric_raw_attendance_userId_idx" ON "biometric_raw_attendance"("userId");

-- CreateIndex
CREATE INDEX "biometric_raw_attendance_processed_idx" ON "biometric_raw_attendance"("processed");

-- CreateIndex
CREATE INDEX "biometric_raw_attendance_timestamp_idx" ON "biometric_raw_attendance"("timestamp");

-- CreateIndex
CREATE UNIQUE INDEX "biometric_raw_attendance_deviceId_employeeCode_timestamp_key" ON "biometric_raw_attendance"("deviceId", "employeeCode", "timestamp");

-- CreateIndex
CREATE INDEX "biometric_device_logs_deviceId_createdAt_idx" ON "biometric_device_logs"("deviceId", "createdAt");

-- CreateIndex
CREATE INDEX "biometric_device_logs_createdAt_idx" ON "biometric_device_logs"("createdAt");

-- CreateIndex
CREATE INDEX "attendance_source_idx" ON "attendance"("source");

-- CreateIndex
CREATE INDEX "users_biometricId_idx" ON "users"("biometricId");

-- AddForeignKey
ALTER TABLE "device_commands" ADD CONSTRAINT "device_commands_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "biometric_devices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "biometric_raw_attendance" ADD CONSTRAINT "biometric_raw_attendance_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "biometric_devices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "biometric_raw_attendance" ADD CONSTRAINT "biometric_raw_attendance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "biometric_raw_attendance" ADD CONSTRAINT "biometric_raw_attendance_attendanceId_fkey" FOREIGN KEY ("attendanceId") REFERENCES "attendance"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "biometric_device_logs" ADD CONSTRAINT "biometric_device_logs_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "biometric_devices"("id") ON DELETE SET NULL ON UPDATE CASCADE;
