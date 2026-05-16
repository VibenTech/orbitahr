DO $$ BEGIN
  CREATE TYPE "BenefitType" AS ENUM ('HEALTH', 'DENTAL', 'VISION', 'PENSION', 'LIFE_INSURANCE', 'OTHER');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE "EnrollmentStatus" AS ENUM ('ACTIVE', 'WAIVED', 'PENDING', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "benefit_plans" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "type" "BenefitType" NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "benefit_plans_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "benefit_enrollments" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "plan_id" TEXT NOT NULL,
  "enrolled_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "status" "EnrollmentStatus" NOT NULL DEFAULT 'PENDING',
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "benefit_enrollments_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "benefit_enrollments_user_plan_key" ON "benefit_enrollments"("user_id", "plan_id");
CREATE INDEX IF NOT EXISTS "benefit_enrollments_user_id_idx" ON "benefit_enrollments"("user_id");
DO $$ BEGIN
  ALTER TABLE "benefit_enrollments" ADD CONSTRAINT "benefit_enrollments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "benefit_enrollments" ADD CONSTRAINT "benefit_enrollments_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "benefit_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
