/*
  Warnings:

  - You are about to drop the column `department` on the `SuccessionPlan` table. All the data in the column will be lost.
  - You are about to drop the column `successorEmployeeId` on the `SuccessionPlan` table. All the data in the column will be lost.
  - Added the required column `code` to the `SuccessionPlan` table without a default value. This is not possible if the table is not empty.

  Note: the auto-generated diff also proposed dropping/recreating several
  unrelated composite `*_employee_ws_fkey` foreign keys and the
  `employee_workspace_id_uq` index (hand-written tenant-isolation safety net
  added directly via raw SQL in `20260710000000_enterprise_revamp_workspaces_rbac_policies`,
  not representable in schema.prisma) — those statements were intentionally
  removed from this migration; only SuccessionPlan/SuccessionCandidate
  changes are applied here.
*/
-- DropForeignKey
ALTER TABLE "SuccessionPlan" DROP CONSTRAINT "SuccessionPlan_successorEmployeeId_fkey";

-- AlterTable
ALTER TABLE "SuccessionPlan" DROP COLUMN "department",
DROP COLUMN "successorEmployeeId",
ADD COLUMN     "code" TEXT NOT NULL,
ADD COLUMN     "departmentId" TEXT,
ADD COLUMN     "mitigationSteps" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "riskReason" TEXT,
ADD COLUMN     "riskScore" INTEGER,
ALTER COLUMN "readiness" SET DEFAULT 'NO_SUCCESSOR';

-- CreateTable
CREATE TABLE "SuccessionCandidate" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "lane" "Readiness" NOT NULL DEFAULT 'READY_NOW',
    "readinessPct" INTEGER NOT NULL DEFAULT 50,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SuccessionCandidate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SuccessionCandidate_workspaceId_planId_idx" ON "SuccessionCandidate"("workspaceId", "planId");

-- CreateIndex
CREATE INDEX "SuccessionCandidate_employeeId_idx" ON "SuccessionCandidate"("employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "SuccessionCandidate_planId_employeeId_key" ON "SuccessionCandidate"("planId", "employeeId");

-- CreateIndex
CREATE INDEX "SuccessionPlan_departmentId_idx" ON "SuccessionPlan"("departmentId");

-- AddForeignKey
ALTER TABLE "SuccessionPlan" ADD CONSTRAINT "SuccessionPlan_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SuccessionCandidate" ADD CONSTRAINT "SuccessionCandidate_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SuccessionCandidate" ADD CONSTRAINT "SuccessionCandidate_planId_fkey" FOREIGN KEY ("planId") REFERENCES "SuccessionPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SuccessionCandidate" ADD CONSTRAINT "SuccessionCandidate_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
