-- AddIndex for Attendance.date — enables efficient date-range queries (daily reports, absence scans)
CREATE INDEX IF NOT EXISTS "attendance_date_idx" ON "attendance"("date");
