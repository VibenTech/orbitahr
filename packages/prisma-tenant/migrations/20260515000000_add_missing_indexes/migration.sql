-- AddIndex for LeaveRequest.userId
CREATE INDEX IF NOT EXISTS "leave_requests_userId_idx" ON "leave_requests"("userId");

-- AddIndex for LeaveRequest.status
CREATE INDEX IF NOT EXISTS "leave_requests_status_idx" ON "leave_requests"("status");

-- AddIndex for Job.status
CREATE INDEX IF NOT EXISTS "jobs_status_idx" ON "jobs"("status");

-- AddIndex for Job.isActive + status (used by public job listings and soft-delete filter)
CREATE INDEX IF NOT EXISTS "jobs_isActive_status_idx" ON "jobs"("isActive", "status");

-- AddIndex for Task.projectId + status (used by kanban board queries)
CREATE INDEX IF NOT EXISTS "tasks_projectId_status_idx" ON "tasks"("projectId", "status");
