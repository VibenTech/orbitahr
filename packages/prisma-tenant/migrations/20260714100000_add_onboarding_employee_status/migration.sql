-- The tenant-web Employees page has always rendered an "Onboarding" tab and
-- KPI, but EmployeeStatus had no matching value, so both were permanently 0.
-- Postgres appends the new label; BEFORE 'ACTIVE' keeps the enum's declared
-- order aligned with the lifecycle (and with schema.prisma).
ALTER TYPE "EmployeeStatus" ADD VALUE IF NOT EXISTS 'ONBOARDING' BEFORE 'ACTIVE';
