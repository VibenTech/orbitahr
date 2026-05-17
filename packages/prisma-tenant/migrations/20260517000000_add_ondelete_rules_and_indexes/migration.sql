-- ─────────────────────────────────────────────────────────────────────────────
-- Migration: add_ondelete_rules_and_indexes
-- Fixes:
--   DB-C-01  — Add onDelete: SetNull to optional FK relations missing cascade rules
--   DB-H-02  — Add missing indexes to high-priority query columns
--   DB-C-02  — Add missing indexes (continued)
--   DB-M-01  — Fix LeaveEncashment leaveType FK: Restrict → Cascade
-- ─────────────────────────────────────────────────────────────────────────────

-- ─── Fix DB-M-01: LeaveEncashment.leaveTypeId → Cascade (was Restrict) ───────
ALTER TABLE "leave_encashments"
  DROP CONSTRAINT IF EXISTS "leave_encashments_leaveTypeId_fkey";
ALTER TABLE "leave_encashments"
  ADD CONSTRAINT "leave_encashments_leaveTypeId_fkey"
  FOREIGN KEY ("leaveTypeId") REFERENCES "leave_types"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ─── Fix DB-C-01: SalaryRevision.revisedById → nullable + SetNull ────────────
-- Make the column nullable so SetNull semantics are valid
ALTER TABLE "salary_revisions"
  ALTER COLUMN "revised_by_id" DROP NOT NULL;

-- Drop the old RESTRICT FK and re-add with SET NULL
ALTER TABLE "salary_revisions"
  DROP CONSTRAINT IF EXISTS "salary_revisions_revised_by_id_fkey";
ALTER TABLE "salary_revisions"
  ADD CONSTRAINT "salary_revisions_revised_by_id_fkey"
  FOREIGN KEY ("revised_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Note: The following FK constraints already have correct onDelete rules in the DB
-- (verified against init migration and subsequent migrations):
--   departments_managerId_fkey         → SET NULL  ✓
--   positions_departmentId_fkey        → SET NULL  ✓
--   positions_roleId_fkey              → SET NULL  ✓  (added in 20260513230000)
--   users_departmentId_fkey            → SET NULL  ✓
--   users_managerId_fkey               → SET NULL  ✓
--   users_positionId_fkey              → SET NULL  ✓
--   users_roleId_fkey                  → SET NULL  ✓  (added in 20260513210000)
--   attendance_approvedBy_fkey         → SET NULL  ✓
--   leave_requests_adminApprovedBy_fkey  → SET NULL  ✓
--   leave_requests_hrApprovedBy_fkey     → SET NULL  ✓
--   leave_requests_managerApprovedBy_fkey → SET NULL  ✓
--   leave_requests_rejectedBy_fkey      → SET NULL  ✓
-- The schema.prisma was updated to explicitly declare these for documentation clarity.

-- ─── Fix DB-H-02 / DB-C-02: Add missing indexes ───────────────────────────────

-- User model: departmentId, managerId, positionId, roleId
CREATE INDEX IF NOT EXISTS "users_departmentId_idx" ON "users"("departmentId");
CREATE INDEX IF NOT EXISTS "users_managerId_idx"    ON "users"("managerId");
CREATE INDEX IF NOT EXISTS "users_positionId_idx"   ON "users"("positionId");
CREATE INDEX IF NOT EXISTS "users_roleId_idx"       ON "users"("roleId");

-- Payroll model: userId (standalone; unique already covers userId as leading col)
CREATE INDEX IF NOT EXISTS "payroll_userId_idx" ON "payroll"("userId");

-- JobApplication model: jobId
CREATE INDEX IF NOT EXISTS "job_applications_jobId_idx" ON "job_applications"("jobId");

-- Attendance model: userId (separate from unique), checkIn, checkOut
CREATE INDEX IF NOT EXISTS "attendance_userId_idx"   ON "attendance"("userId");
CREATE INDEX IF NOT EXISTS "attendance_checkIn_idx"  ON "attendance"("checkIn");
CREATE INDEX IF NOT EXISTS "attendance_checkOut_idx" ON "attendance"("checkOut");

-- SalaryRevision model: revisedById, effectiveDate
CREATE INDEX IF NOT EXISTS "salary_revisions_revised_by_id_idx" ON "salary_revisions"("revised_by_id");
CREATE INDEX IF NOT EXISTS "salary_revisions_effective_date_idx" ON "salary_revisions"("effective_date");

-- EmployeeLeaveBalance model: year, (userId, year)
CREATE INDEX IF NOT EXISTS "employee_leave_balances_year_idx"        ON "employee_leave_balances"("year");
CREATE INDEX IF NOT EXISTS "employee_leave_balances_userId_year_idx" ON "employee_leave_balances"("userId", "year");

-- Task model: createdById
CREATE INDEX IF NOT EXISTS "tasks_createdById_idx" ON "tasks"("createdById");

-- DisciplinaryAction model: issuedById (mapped to issued_by_id)
CREATE INDEX IF NOT EXISTS "disciplinary_actions_issued_by_id_idx" ON "disciplinary_actions"("issued_by_id");
