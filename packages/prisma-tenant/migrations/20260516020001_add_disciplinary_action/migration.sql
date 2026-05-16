DO $$ BEGIN
  CREATE TYPE "DisciplinaryType" AS ENUM ('VERBAL_WARNING', 'WRITTEN_WARNING', 'FINAL_WARNING', 'SUSPENSION', 'PIP', 'TERMINATION');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE "DisciplinaryStatus" AS ENUM ('ACTIVE', 'RESOLVED', 'APPEALED', 'WITHDRAWN');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE TABLE IF NOT EXISTS "disciplinary_actions" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "type" "DisciplinaryType" NOT NULL,
  "description" TEXT NOT NULL,
  "action_date" TIMESTAMP(3) NOT NULL,
  "status" "DisciplinaryStatus" NOT NULL DEFAULT 'ACTIVE',
  "issued_by_id" TEXT NOT NULL,
  "resolved_at" TIMESTAMP(3),
  "notes" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "disciplinary_actions_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "disciplinary_actions_user_id_idx" ON "disciplinary_actions"("user_id");
DO $$ BEGIN
  ALTER TABLE "disciplinary_actions" ADD CONSTRAINT "disciplinary_actions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "disciplinary_actions" ADD CONSTRAINT "disciplinary_actions_issued_by_id_fkey" FOREIGN KEY ("issued_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
