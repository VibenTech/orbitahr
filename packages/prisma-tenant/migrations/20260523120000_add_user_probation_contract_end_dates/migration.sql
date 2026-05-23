-- User probation and contract end dates (HR employee profile)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "probationEndDate" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "contractEndDate" TIMESTAMP(3);
