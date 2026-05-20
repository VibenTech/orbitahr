-- CreateEnum
CREATE TYPE "BadgeType" AS ENUM (
  'INNOVATION',
  'TEAMWORK',
  'LEADERSHIP',
  'EXCELLENCE',
  'MENTORSHIP',
  'CUSTOMER_FOCUS',
  'PROBLEM_SOLVER',
  'RISING_STAR',
  'ABOVE_AND_BEYOND',
  'CULTURE_CHAMPION'
);

-- CreateTable
CREATE TABLE "recognitions" (
    "id" TEXT NOT NULL,
    "from_user_id" TEXT NOT NULL,
    "to_user_id" TEXT NOT NULL,
    "badge" "BadgeType" NOT NULL,
    "message" TEXT NOT NULL,
    "is_public" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recognitions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "recognitions_to_user_id_idx" ON "recognitions"("to_user_id");

-- CreateIndex
CREATE INDEX "recognitions_from_user_id_idx" ON "recognitions"("from_user_id");

-- CreateIndex
CREATE INDEX "recognitions_created_at_idx" ON "recognitions"("created_at");

-- AddForeignKey
ALTER TABLE "recognitions" ADD CONSTRAINT "recognitions_from_user_id_fkey" FOREIGN KEY ("from_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recognitions" ADD CONSTRAINT "recognitions_to_user_id_fkey" FOREIGN KEY ("to_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
