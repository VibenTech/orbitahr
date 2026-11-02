ALTER TABLE "CmsMediaAsset"
  ALTER COLUMN "data" DROP NOT NULL,
  ADD COLUMN "storageKey" TEXT;

CREATE UNIQUE INDEX "CmsMediaAsset_storageKey_key" ON "CmsMediaAsset"("storageKey");
