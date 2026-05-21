-- Career API CORS allowlist per tenant (configured in Jobs → Career API).
ALTER TABLE "job_board_settings" ADD COLUMN "allowed_cors_origins" TEXT[] NOT NULL DEFAULT '{}';
