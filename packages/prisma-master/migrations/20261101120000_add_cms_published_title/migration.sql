ALTER TABLE "CmsPage" ADD COLUMN "publishedTitle" TEXT;

-- Preserve titles on rows that were published before the draft/live title split.
UPDATE "CmsPage"
SET "publishedTitle" = "title"
WHERE "publishedVersion" IS NOT NULL;
