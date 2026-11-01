CREATE TABLE "CmsSiteTheme" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "draftTheme" JSONB NOT NULL,
    "publishedTheme" JSONB NOT NULL,
    "draftVersion" INTEGER NOT NULL DEFAULT 1,
    "publishedVersion" INTEGER NOT NULL DEFAULT 1,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CmsSiteTheme_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CmsSiteThemeRevision" (
    "id" TEXT NOT NULL,
    "themeId" TEXT NOT NULL DEFAULT 'global',
    "version" INTEGER NOT NULL,
    "theme" JSONB NOT NULL,
    "changeNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CmsSiteThemeRevision_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CmsSiteThemeRevision_themeId_version_key" ON "CmsSiteThemeRevision"("themeId", "version");
CREATE INDEX "CmsSiteThemeRevision_themeId_createdAt_idx" ON "CmsSiteThemeRevision"("themeId", "createdAt");
ALTER TABLE "CmsSiteThemeRevision" ADD CONSTRAINT "CmsSiteThemeRevision_themeId_fkey" FOREIGN KEY ("themeId") REFERENCES "CmsSiteTheme"("id") ON DELETE CASCADE ON UPDATE CASCADE;
