-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "locked_for_billing" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "requires_manager_approval" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;
