ALTER TABLE "CmsMediaAsset" ADD COLUMN "publishedAt" TIMESTAMP(3);
-- Assets previously uploaded under the old public-media contract stay available.
UPDATE "CmsMediaAsset" SET "publishedAt" = "createdAt";
