-- Restore the Career API settings table. It existed before the enterprise schema
-- baseline (migrations 20260514180000 / 20260521120000) but was left out of
-- 0_init, so every tenant DB built from the current history lacks it and the
-- public Career API + Settings → Job board return 500.
-- Idempotent: DBs that still carry the old table are left untouched.
CREATE TABLE IF NOT EXISTS "job_board_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "application_secret_hash" TEXT,
    "application_secret_issued_at" TIMESTAMP(3),
    "apply_secret_prefix" TEXT,
    "allowed_cors_origins" TEXT[] NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "job_board_settings_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "job_board_settings" ADD COLUMN IF NOT EXISTS "allowed_cors_origins" TEXT[] NOT NULL DEFAULT '{}';
