CREATE TYPE "EmailTemplateStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

CREATE TABLE "EmailTemplate" (
  "id" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "category" TEXT NOT NULL DEFAULT 'GENERAL',
  "subject" TEXT NOT NULL,
  "previewText" TEXT,
  "htmlBody" TEXT NOT NULL,
  "textBody" TEXT,
  "blocks" JSONB NOT NULL DEFAULT '[]',
  "variables" JSONB NOT NULL DEFAULT '[]',
  "status" "EmailTemplateStatus" NOT NULL DEFAULT 'DRAFT',
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdById" TEXT,
  "updatedById" TEXT,
  "publishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EmailTemplate_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EmailTemplate_key_key" ON "EmailTemplate"("key");
CREATE INDEX "EmailTemplate_status_category_updatedAt_idx" ON "EmailTemplate"("status", "category", "updatedAt");

CREATE TABLE "EmailTemplateRevision" (
  "id" TEXT NOT NULL,
  "templateId" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "snapshot" JSONB NOT NULL,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EmailTemplateRevision_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EmailTemplateRevision_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "EmailTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "EmailTemplateRevision_templateId_version_key" ON "EmailTemplateRevision"("templateId", "version");
CREATE INDEX "EmailTemplateRevision_templateId_createdAt_idx" ON "EmailTemplateRevision"("templateId", "createdAt");

CREATE TABLE "TenantStoragePolicy" (
  "plan" "PlanType" NOT NULL,
  "limitBytes" BIGINT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TenantStoragePolicy_pkey" PRIMARY KEY ("plan")
);
INSERT INTO "TenantStoragePolicy" ("plan", "limitBytes", "updatedAt") VALUES
  ('FREE', 5368709120, CURRENT_TIMESTAMP),
  ('STARTER', 53687091200, CURRENT_TIMESTAMP),
  ('PROFESSIONAL', 536870912000, CURRENT_TIMESTAMP),
  ('GROWTH', 536870912000, CURRENT_TIMESTAMP),
  ('ENTERPRISE', NULL, CURRENT_TIMESTAMP);

CREATE TABLE "TenantStorageUsage" (
  "tenantId" TEXT NOT NULL,
  "usedBytes" BIGINT NOT NULL DEFAULT 0,
  "reservedBytes" BIGINT NOT NULL DEFAULT 0,
  "objectCount" INTEGER NOT NULL DEFAULT 0,
  "overrideLimitBytes" BIGINT,
  "reconciledAt" TIMESTAMP(3),
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TenantStorageUsage_pkey" PRIMARY KEY ("tenantId"),
  CONSTRAINT "TenantStorageUsage_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "TenantStorageObject" (
  "objectKey" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "originalName" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "sizeBytes" BIGINT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TenantStorageObject_pkey" PRIMARY KEY ("objectKey"),
  CONSTRAINT "TenantStorageObject_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "TenantStorageUsage"("tenantId") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "TenantStorageObject_tenantId_category_createdAt_idx" ON "TenantStorageObject"("tenantId", "category", "createdAt");

UPDATE "PlatformRole"
SET "permissionKeys" = ARRAY(
  SELECT DISTINCT permission
  FROM unnest("permissionKeys" || ARRAY[
    'templates.view', 'templates.manage', 'templates.publish', 'templates.send',
    'storage.view', 'storage.manage_limits'
  ]) AS permission
  ORDER BY permission
)
WHERE "id" IN ('platform-owner', 'platform-administrator');
