DO $$ BEGIN
  CREATE TYPE "OffboardingReason" AS ENUM ('RESIGNATION', 'TERMINATION', 'RETIREMENT', 'END_OF_CONTRACT', 'OTHER');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE "OffboardingStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE "OffboardingTaskCategory" AS ENUM ('IT', 'HR', 'FINANCE', 'MANAGER', 'LEGAL');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "offboarding_processes" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "initiated_by_id" TEXT NOT NULL,
  "reason" "OffboardingReason" NOT NULL,
  "last_working_date" TIMESTAMP(3) NOT NULL,
  "status" "OffboardingStatus" NOT NULL DEFAULT 'IN_PROGRESS',
  "notes" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "offboarding_processes_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "offboarding_processes_user_id_key" ON "offboarding_processes"("user_id");
DO $$ BEGIN
  ALTER TABLE "offboarding_processes" ADD CONSTRAINT "offboarding_processes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "offboarding_processes" ADD CONSTRAINT "offboarding_processes_initiated_by_id_fkey" FOREIGN KEY ("initiated_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "offboarding_tasks" (
  "id" TEXT NOT NULL,
  "process_id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "category" "OffboardingTaskCategory" NOT NULL,
  "assigned_to_id" TEXT,
  "completed_at" TIMESTAMP(3),
  "due_date" TIMESTAMP(3),
  "notes" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "offboarding_tasks_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "offboarding_tasks_process_id_idx" ON "offboarding_tasks"("process_id");
DO $$ BEGIN
  ALTER TABLE "offboarding_tasks" ADD CONSTRAINT "offboarding_tasks_process_id_fkey" FOREIGN KEY ("process_id") REFERENCES "offboarding_processes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "offboarding_tasks" ADD CONSTRAINT "offboarding_tasks_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "exit_interviews" (
  "id" TEXT NOT NULL,
  "process_id" TEXT NOT NULL,
  "responses" JSONB NOT NULL DEFAULT '{}',
  "conducted_by_id" TEXT,
  "conducted_at" TIMESTAMP(3),
  "rating" INTEGER,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "exit_interviews_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "exit_interviews_process_id_key" ON "exit_interviews"("process_id");
DO $$ BEGIN
  ALTER TABLE "exit_interviews" ADD CONSTRAINT "exit_interviews_process_id_fkey" FOREIGN KEY ("process_id") REFERENCES "offboarding_processes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "exit_interviews" ADD CONSTRAINT "exit_interviews_conducted_by_id_fkey" FOREIGN KEY ("conducted_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
