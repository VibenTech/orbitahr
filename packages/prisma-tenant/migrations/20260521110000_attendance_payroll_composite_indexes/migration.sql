-- Composite indexes for attendance approval lists, analytics heatmap filters, and payroll HR views.
CREATE INDEX "attendance_userId_status_idx" ON "attendance"("userId", "status");
CREATE INDEX "attendance_status_date_idx" ON "attendance"("status", "date");

CREATE INDEX "payroll_userId_status_idx" ON "payroll"("userId", "status");
CREATE INDEX "payroll_status_idx" ON "payroll"("status");
