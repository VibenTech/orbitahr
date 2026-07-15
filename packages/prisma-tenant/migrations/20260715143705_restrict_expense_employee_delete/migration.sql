-- Protect financial expense history from employee hard-deletes.
-- Change the Expense -> Employee FK from ON DELETE CASCADE to ON DELETE RESTRICT,
-- so a stray hard-delete (or manual psql DELETE) of an employee can no longer
-- silently destroy their expense records. This matches the existing treatment of
-- PayrollItem / SalaryRevision / LeaveEncashment / EmployeeCompensation, which are
-- all already RESTRICT. The workspace purge deletes expenses explicitly before
-- employees, so intentional teardown still works.
ALTER TABLE "Expense" DROP CONSTRAINT "Expense_employeeId_fkey";
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
