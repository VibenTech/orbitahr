-- CreateTable
CREATE TABLE "biometric_enrolled_users" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "pin" TEXT NOT NULL,
    "name" TEXT,
    "privilege" INTEGER NOT NULL DEFAULT 0,
    "cardNumber" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "biometric_enrolled_users_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "biometric_enrolled_users_deviceId_idx" ON "biometric_enrolled_users"("deviceId");

-- CreateIndex
CREATE UNIQUE INDEX "biometric_enrolled_users_deviceId_pin_key" ON "biometric_enrolled_users"("deviceId", "pin");

-- AddForeignKey
ALTER TABLE "biometric_enrolled_users" ADD CONSTRAINT "biometric_enrolled_users_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "biometric_devices"("id") ON DELETE CASCADE ON UPDATE CASCADE;
