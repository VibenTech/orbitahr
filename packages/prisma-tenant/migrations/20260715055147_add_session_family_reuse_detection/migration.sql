-- Add refresh-token family + rotation tracking to Session (H-14 reuse detection).
-- familyId is required; existing session rows are backfilled to their own id
-- (each existing session becomes its own single-member family) before the NOT
-- NULL constraint. Sessions are short-lived (7-day TTL) so this is low-impact.

-- 1. Add columns — familyId nullable so existing rows can be backfilled.
ALTER TABLE "Session" ADD COLUMN "familyId" TEXT;
ALTER TABLE "Session" ADD COLUMN "rotatedAt" TIMESTAMP(3);

-- 2. Backfill: an existing session is its own family.
UPDATE "Session" SET "familyId" = "id" WHERE "familyId" IS NULL;

-- 3. Enforce NOT NULL now that every row is populated.
ALTER TABLE "Session" ALTER COLUMN "familyId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "Session_familyId_idx" ON "Session"("familyId");
