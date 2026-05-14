-- Public career-site integrations: stores bcrypt hash only (plain secret shown once on rotate).
CREATE TABLE "job_board_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "application_secret_hash" TEXT,
    "application_secret_issued_at" TIMESTAMP(3),
    "apply_secret_prefix" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "job_board_settings_pkey" PRIMARY KEY ("id")
);
