-- CreateEnum
CREATE TYPE "OneOnOneStatus" AS ENUM ('SCHEDULED', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "OneOnOneMeeting" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "organizerId" TEXT NOT NULL,
    "attendeeId" TEXT NOT NULL,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "durationMinutes" INTEGER NOT NULL DEFAULT 30,
    "location" TEXT,
    "meetingLink" TEXT,
    "agenda" TEXT,
    "notes" TEXT,
    "status" "OneOnOneStatus" NOT NULL DEFAULT 'SCHEDULED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "OneOnOneMeeting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OneOnOneMeeting_workspaceId_scheduledAt_idx" ON "OneOnOneMeeting"("workspaceId", "scheduledAt");

-- CreateIndex
CREATE INDEX "OneOnOneMeeting_organizerId_idx" ON "OneOnOneMeeting"("organizerId");

-- CreateIndex
CREATE INDEX "OneOnOneMeeting_attendeeId_idx" ON "OneOnOneMeeting"("attendeeId");

-- CreateIndex
CREATE INDEX "OneOnOneMeeting_status_idx" ON "OneOnOneMeeting"("status");

-- AddForeignKey
ALTER TABLE "OneOnOneMeeting" ADD CONSTRAINT "OneOnOneMeeting_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OneOnOneMeeting" ADD CONSTRAINT "OneOnOneMeeting_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OneOnOneMeeting" ADD CONSTRAINT "OneOnOneMeeting_attendeeId_fkey" FOREIGN KEY ("attendeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
