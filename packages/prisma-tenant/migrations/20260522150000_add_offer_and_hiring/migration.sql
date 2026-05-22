-- Migration: 20260522150000_add_offer_and_hiring
-- Add HIRED value to ApplicationStatus enum
ALTER TYPE "ApplicationStatus" ADD VALUE IF NOT EXISTS 'HIRED';

-- Create OfferStatus enum
DO $$ BEGIN
    CREATE TYPE "OfferStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'ACCEPTED', 'DECLINED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Add hire tracking columns to job_applications
ALTER TABLE "job_applications" ADD COLUMN IF NOT EXISTS "hired_user_id" TEXT;
ALTER TABLE "job_applications" ADD COLUMN IF NOT EXISTS "hired_at" TIMESTAMP(3);

-- Add unique constraint on hired_user_id
DO $$ BEGIN
    ALTER TABLE "job_applications" ADD CONSTRAINT "job_applications_hired_user_id_key" UNIQUE ("hired_user_id");
EXCEPTION
    WHEN duplicate_table THEN null;
    WHEN duplicate_object THEN null;
END $$;

-- Add foreign key from job_applications.hired_user_id -> users.id
DO $$ BEGIN
    ALTER TABLE "job_applications" ADD CONSTRAINT "job_applications_hired_user_id_fkey"
        FOREIGN KEY ("hired_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Create offers table
CREATE TABLE IF NOT EXISTS "offers" (
    "id"             TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "job_id"         TEXT NOT NULL,
    "salary"         DECIMAL(12,2) NOT NULL,
    "joining_date"   TIMESTAMP(3) NOT NULL,
    "position"       TEXT NOT NULL,
    "department"     TEXT NOT NULL,
    "manager_id"     TEXT,
    "expiry_date"    TIMESTAMP(3) NOT NULL,
    "status"         "OfferStatus" NOT NULL DEFAULT 'PENDING',
    "notes"          TEXT,
    "created_by_id"  TEXT NOT NULL,
    "created_at"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"     TIMESTAMP(3) NOT NULL,

    CONSTRAINT "offers_pkey" PRIMARY KEY ("id")
);

-- Unique constraint: one offer per application
CREATE UNIQUE INDEX IF NOT EXISTS "offers_application_id_key" ON "offers"("application_id");
CREATE INDEX IF NOT EXISTS "offers_application_id_idx" ON "offers"("application_id");
CREATE INDEX IF NOT EXISTS "offers_job_id_idx" ON "offers"("job_id");

-- Add foreign key from offers.application_id -> job_applications.id
DO $$ BEGIN
    ALTER TABLE "offers" ADD CONSTRAINT "offers_application_id_fkey"
        FOREIGN KEY ("application_id") REFERENCES "job_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
