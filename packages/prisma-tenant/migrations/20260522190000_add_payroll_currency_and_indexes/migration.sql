-- Migration: 20260522190000_add_payroll_currency_and_indexes
-- Adds the missing 'currency' column to the 'payroll' table and creates the missing composite index.

ALTER TABLE "payroll" ADD COLUMN IF NOT EXISTS "currency" TEXT NOT NULL DEFAULT 'USD';

CREATE INDEX IF NOT EXISTS "payroll_year_month_status_idx" ON "payroll"("year", "month", "status");
