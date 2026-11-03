CREATE TABLE "CmsSiteChrome" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "draftNavigation" JSONB NOT NULL,
    "draftFooter" JSONB NOT NULL,
    "publishedNavigation" JSONB NOT NULL,
    "publishedFooter" JSONB NOT NULL,
    "draftVersion" INTEGER NOT NULL DEFAULT 1,
    "publishedVersion" INTEGER NOT NULL DEFAULT 1,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CmsSiteChrome_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CmsSiteChromeRevision" (
    "id" TEXT NOT NULL,
    "chromeId" TEXT NOT NULL DEFAULT 'global',
    "version" INTEGER NOT NULL,
    "navigation" JSONB NOT NULL,
    "footer" JSONB NOT NULL,
    "changeNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CmsSiteChromeRevision_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CmsSiteChromeRevision_chromeId_version_key" ON "CmsSiteChromeRevision"("chromeId", "version");
CREATE INDEX "CmsSiteChromeRevision_chromeId_createdAt_idx" ON "CmsSiteChromeRevision"("chromeId", "createdAt");
ALTER TABLE "CmsSiteChromeRevision" ADD CONSTRAINT "CmsSiteChromeRevision_chromeId_fkey" FOREIGN KEY ("chromeId") REFERENCES "CmsSiteChrome"("id") ON DELETE CASCADE ON UPDATE CASCADE;
