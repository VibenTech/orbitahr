-- AlterEnum
-- Kept in its own migration: Postgres can't use a newly added enum value in
-- the same transaction that adds it, and the backfill that follows needs it.
ALTER TYPE "RbacModule" ADD VALUE IF NOT EXISTS 'time-clock';
