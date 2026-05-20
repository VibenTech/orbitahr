-- AlterTable: replace single "date" column with startDate + endDate range on public_holidays

-- Step 1: add new columns as nullable so we can backfill
ALTER TABLE "public_holidays" ADD COLUMN "startDate" TIMESTAMP(3);
ALTER TABLE "public_holidays" ADD COLUMN "endDate"   TIMESTAMP(3);

-- Step 2: backfill both from the existing single date
UPDATE "public_holidays" SET "startDate" = "date", "endDate" = "date";

-- Step 3: enforce NOT NULL now that data is populated
ALTER TABLE "public_holidays" ALTER COLUMN "startDate" SET NOT NULL;
ALTER TABLE "public_holidays" ALTER COLUMN "endDate"   SET NOT NULL;

-- Step 4: drop the old unique constraint on date and the column itself
ALTER TABLE "public_holidays" DROP CONSTRAINT IF EXISTS "public_holidays_date_key";
ALTER TABLE "public_holidays" DROP COLUMN "date";
