-- Add leave-approval policy columns to attendance_rules
-- These were added to the Prisma schema but the migration was never created.
ALTER TABLE "attendance_rules"
  ADD COLUMN IF NOT EXISTS "requireManagerLeaveApproval" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "requireHrLeaveApproval" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "requireAdminLeaveApproval" BOOLEAN NOT NULL DEFAULT false;

-- Grant application-user access to in_app_notifications.
-- The table was created by a prior migration running as tenant_admin, so the
-- per-tenant app user had no SELECT/INSERT/UPDATE/DELETE rights on it.
-- We use DO $$ so the statement is safe to re-run and handles any username.
DO $$
DECLARE
  app_user TEXT;
BEGIN
  -- The app user follows the pattern "<slug>_user".  Find the first non-admin
  -- role that owns no superuser attributes.
  SELECT rolname INTO app_user
  FROM pg_roles
  WHERE rolsuper = false
    AND rolname NOT IN ('postgres', 'tenant_admin')
    AND rolname LIKE '%_user'
  LIMIT 1;

  IF app_user IS NOT NULL THEN
    EXECUTE format(
      'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE in_app_notifications TO %I',
      app_user
    );
  END IF;
END $$;
