-- AddColumn: supporting document for a leave request (doctor's note etc.).
-- Backs LeavePolicy.documentRequiredAfterDays, which until now could be
-- configured but never satisfied — there was nowhere to store the document.
ALTER TABLE "LeaveRequest" ADD COLUMN "documentUrl" TEXT;
