-- AlterTable
ALTER TABLE "LeaveRequest"
  ADD COLUMN     "managerApprovedBy" TEXT,
  ADD COLUMN     "managerApprovedAt" TIMESTAMP(3),
  ADD COLUMN     "hrApprovedBy" TEXT,
  ADD COLUMN     "hrApprovedAt" TIMESTAMP(3);

ALTER TABLE "LeaveRequest" ALTER COLUMN "status" SET DEFAULT 'PENDING_MANAGER';
