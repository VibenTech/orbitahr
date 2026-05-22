-- CreateTable: overtime_requests (manual employee overtime submissions)
CREATE TABLE IF NOT EXISTS "overtime_requests" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "workDate" TIMESTAMP(3) NOT NULL,
    "overtimeHours" DOUBLE PRECISION NOT NULL,
    "reason" TEXT NOT NULL,
    "checkInTime" TIMESTAMP(3),
    "checkOutTime" TIMESTAMP(3),
    "status" "ApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "attendanceId" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "overtime_requests_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "overtime_requests_attendanceId_key" ON "overtime_requests"("attendanceId");
CREATE UNIQUE INDEX IF NOT EXISTS "overtime_requests_userId_workDate_key" ON "overtime_requests"("userId", "workDate");
CREATE INDEX IF NOT EXISTS "overtime_requests_userId_idx" ON "overtime_requests"("userId");
CREATE INDEX IF NOT EXISTS "overtime_requests_status_idx" ON "overtime_requests"("status");

ALTER TABLE "overtime_requests" ADD CONSTRAINT "overtime_requests_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "overtime_requests" ADD CONSTRAINT "overtime_requests_reviewedById_fkey"
    FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "overtime_requests" ADD CONSTRAINT "overtime_requests_attendanceId_fkey"
    FOREIGN KEY ("attendanceId") REFERENCES "attendance"("id") ON DELETE SET NULL ON UPDATE CASCADE;
