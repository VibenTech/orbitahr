CREATE TABLE IF NOT EXISTS "salary_revisions" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "previous_salary" DECIMAL(10,2) NOT NULL,
  "new_salary" DECIMAL(10,2) NOT NULL,
  "effective_date" TIMESTAMP(3) NOT NULL,
  "reason" TEXT,
  "revised_by_id" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "salary_revisions_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "salary_revisions_user_id_idx" ON "salary_revisions"("user_id");
DO $$ BEGIN
  ALTER TABLE "salary_revisions" ADD CONSTRAINT "salary_revisions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "salary_revisions" ADD CONSTRAINT "salary_revisions_revised_by_id_fkey" FOREIGN KEY ("revised_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
