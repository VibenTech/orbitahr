/*
  Warnings:

  - The primary key for the `GroupMember` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The primary key for the `MessageRead` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - Changed the type of `module` on the `FieldPermission` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `module` on the `Permission` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `module` on the `PositionPermission` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- CreateEnum
CREATE TYPE "RbacModule" AS ENUM ('asset', 'employee', 'payroll', 'leave', 'expense', 'attendance', 'performance', 'document', 'compliance', 'job', 'dashboard', 'team', 'org-chart', 'onboarding', 'offboarding', 'biometric', 'overtime', 'schedules', 'leave-encashment', 'benefits', 'wellness', 'succession', 'workforce', 'team-pulse', 'recognition', 'disciplinary', 'interviews', 'projects', 'communication', 'announcements', 'analytics', 'notifications', 'audit-logs', 'settings', 'workspace');

-- AlterEnum
ALTER TYPE "PermissionAction" ADD VALUE 'IMPORT';

-- DropForeignKey
ALTER TABLE "Attendance" DROP CONSTRAINT "attendance_employee_ws_fkey";

-- DropForeignKey
ALTER TABLE "EmployeeCompensation" DROP CONSTRAINT "employee_compensation_employee_ws_fkey";

-- DropForeignKey
ALTER TABLE "Expense" DROP CONSTRAINT "expense_employee_ws_fkey";

-- DropForeignKey
ALTER TABLE "LeaveBalance" DROP CONSTRAINT "leave_balance_employee_ws_fkey";

-- DropForeignKey
ALTER TABLE "LeaveEncashment" DROP CONSTRAINT "leave_encashment_employee_ws_fkey";

-- DropForeignKey
ALTER TABLE "LeaveLedgerEntry" DROP CONSTRAINT "leave_ledger_employee_ws_fkey";

-- DropForeignKey
ALTER TABLE "LeaveRequest" DROP CONSTRAINT "leave_request_employee_ws_fkey";

-- DropForeignKey
ALTER TABLE "Overtime" DROP CONSTRAINT "overtime_employee_ws_fkey";

-- DropForeignKey
ALTER TABLE "PunchEvent" DROP CONSTRAINT "punch_event_employee_ws_fkey";

-- DropForeignKey
ALTER TABLE "SalaryRevision" DROP CONSTRAINT "salary_revision_employee_ws_fkey";

-- DropIndex
ALTER TABLE "Employee" DROP CONSTRAINT IF EXISTS "employee_workspace_id_uq" CASCADE;
DROP INDEX IF EXISTS "employee_workspace_id_uq";

-- DropIndex
DROP INDEX "Interview_applicationId_idx";

-- AlterTable
ALTER TABLE "AssetMaintenance" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "FieldPermission" DROP COLUMN "module",
ADD COLUMN     "module" "RbacModule" NOT NULL;

-- AlterTable
ALTER TABLE "Group" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "GroupMember" DROP CONSTRAINT "GroupMember_pkey";

-- AlterTable
ALTER TABLE "Message" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "MessageRead" DROP CONSTRAINT "MessageRead_pkey";

-- AlterTable
ALTER TABLE "Permission" DROP COLUMN "module",
ADD COLUMN     "module" "RbacModule" NOT NULL;

-- AlterTable
ALTER TABLE "PositionPermission" DROP COLUMN "module",
ADD COLUMN     "module" "RbacModule" NOT NULL;

-- AlterTable
ALTER TABLE "Space" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "Task" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "TaskComment" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- CreateIndex
CREATE INDEX "DisciplinaryCase_workspaceId_status_idx" ON "DisciplinaryCase"("workspaceId", "status");

-- CreateIndex
CREATE INDEX "FieldPermission_module_action_idx" ON "FieldPermission"("module", "action");

-- CreateIndex
CREATE INDEX "Permission_module_action_idx" ON "Permission"("module", "action");

-- CreateIndex
CREATE UNIQUE INDEX "Permission_roleId_module_action_key" ON "Permission"("roleId", "module", "action");

-- CreateIndex
CREATE INDEX "PositionPermission_module_action_idx" ON "PositionPermission"("module", "action");

-- CreateIndex
CREATE UNIQUE INDEX "PositionPermission_positionId_module_action_key" ON "PositionPermission"("positionId", "module", "action");
