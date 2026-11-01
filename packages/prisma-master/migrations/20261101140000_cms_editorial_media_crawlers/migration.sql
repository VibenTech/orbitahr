CREATE TABLE "CmsBlogPost" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "publishedSlug" TEXT,
    "status" "CmsPageStatus" NOT NULL DEFAULT 'DRAFT',
    "draft" JSONB NOT NULL,
    "published" JSONB,
    "draftVersion" INTEGER NOT NULL DEFAULT 1,
    "publishedVersion" INTEGER,
    "publishedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CmsBlogPost_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CmsBlogRevision" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "changeNote" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CmsBlogRevision_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CmsMediaAsset" (
    "id" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "altText" TEXT NOT NULL DEFAULT '',
    "data" BYTEA NOT NULL,
    "createdByAdminId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CmsMediaAsset_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CmsCrawlerSettings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "settings" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CmsCrawlerSettings_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CmsBlogPost_slug_key" ON "CmsBlogPost"("slug");
CREATE UNIQUE INDEX "CmsBlogPost_publishedSlug_key" ON "CmsBlogPost"("publishedSlug");
CREATE INDEX "CmsBlogPost_status_publishedAt_idx" ON "CmsBlogPost"("status", "publishedAt");
CREATE INDEX "CmsBlogPost_updatedAt_idx" ON "CmsBlogPost"("updatedAt");
CREATE UNIQUE INDEX "CmsBlogRevision_postId_version_key" ON "CmsBlogRevision"("postId", "version");
CREATE INDEX "CmsBlogRevision_postId_createdAt_idx" ON "CmsBlogRevision"("postId", "createdAt");
CREATE INDEX "CmsMediaAsset_createdAt_idx" ON "CmsMediaAsset"("createdAt");

ALTER TABLE "CmsBlogRevision" ADD CONSTRAINT "CmsBlogRevision_postId_fkey"
    FOREIGN KEY ("postId") REFERENCES "CmsBlogPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CmsPageRevision" ADD COLUMN "title" TEXT NOT NULL DEFAULT '';
UPDATE "CmsPageRevision" revision SET "title" = page."title"
FROM "CmsPage" page WHERE revision."pageId" = page."id";

ALTER TABLE "CmsBlogRevision" ADD COLUMN "slug" TEXT NOT NULL DEFAULT '';
UPDATE "CmsBlogRevision" revision SET "slug" = post."slug"
FROM "CmsBlogPost" post WHERE revision."postId" = post."id";

CREATE TABLE "CmsPreviewGrant" (
    "token" TEXT NOT NULL,
    "pageSlug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" JSONB NOT NULL,
    "seo" JSONB NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CmsPreviewGrant_pkey" PRIMARY KEY ("token")
);
CREATE INDEX "CmsPreviewGrant_expiresAt_idx" ON "CmsPreviewGrant"("expiresAt");
