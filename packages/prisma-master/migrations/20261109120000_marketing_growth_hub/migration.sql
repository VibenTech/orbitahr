-- AlterTable
ALTER TABLE "MarketingCampaign" ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "approvedById" TEXT,
ADD COLUMN     "audienceId" TEXT,
ADD COLUMN     "createdById" TEXT,
ADD COLUMN     "lastTestAt" TIMESTAMP(3),
ADD COLUMN     "queuedById" TEXT,
ADD COLUMN     "scheduledAt" TIMESTAMP(3),
ADD COLUMN     "templateVariables" JSONB NOT NULL DEFAULT '{}',
ALTER COLUMN "targetAudience" SET DEFAULT 'SUBSCRIBERS';

-- AlterTable
ALTER TABLE "MarketingLead" ADD COLUMN     "companySize" TEXT,
ADD COLUMN     "consentAt" TIMESTAMP(3),
ADD COLUMN     "consentSource" TEXT,
ADD COLUMN     "country" TEXT,
ADD COLUMN     "demoAt" TIMESTAMP(3),
ADD COLUMN     "demoRequestId" TEXT,
ADD COLUMN     "firstContactAt" TIMESTAMP(3),
ADD COLUMN     "industry" TEXT,
ADD COLUMN     "interests" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "nextFollowUpAt" TIMESTAMP(3),
ADD COLUMN     "ownerId" TEXT,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "sourceCampaignId" TEXT,
ADD COLUMN     "stage" TEXT NOT NULL DEFAULT 'NEW',
ADD COLUMN     "tenantId" TEXT,
ALTER COLUMN "source" SET DEFAULT 'MANUAL',
ALTER COLUMN "status" SET DEFAULT 'NOT_SUBSCRIBED';

-- CreateTable
CREATE TABLE "MarketingActivity" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "actorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MarketingActivity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarketingTask" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "ownerId" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MarketingTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarketingAudience" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "rules" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MarketingAudience_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarketingRecipient" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "leadId" TEXT,
    "email" TEXT NOT NULL,
    "variables" JSONB NOT NULL DEFAULT '{}',
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lockedAt" TIMESTAMP(3),
    "acceptedAt" TIMESTAMP(3),
    "messageId" TEXT,
    "error" TEXT,

    CONSTRAINT "MarketingRecipient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarketingAutomation" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "trigger" TEXT NOT NULL,
    "createdById" TEXT,
    "action" TEXT NOT NULL,
    "delayHours" INTEGER NOT NULL DEFAULT 0,
    "taskTitle" TEXT,
    "templateId" TEXT,
    "ownerId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MarketingAutomation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarketingAutomationRun" (
    "id" TEXT NOT NULL,
    "automationId" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "campaignId" TEXT,
    "error" TEXT,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "MarketingAutomationRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MarketingActivity_leadId_createdAt_idx" ON "MarketingActivity"("leadId", "createdAt");

-- CreateIndex
CREATE INDEX "MarketingTask_completedAt_dueAt_idx" ON "MarketingTask"("completedAt", "dueAt");

-- CreateIndex
CREATE INDEX "MarketingRecipient_status_availableAt_idx" ON "MarketingRecipient"("status", "availableAt");

-- CreateIndex
CREATE UNIQUE INDEX "MarketingRecipient_campaignId_email_key" ON "MarketingRecipient"("campaignId", "email");

-- CreateIndex
CREATE INDEX "MarketingAutomationRun_status_dueAt_idx" ON "MarketingAutomationRun"("status", "dueAt");

-- CreateIndex
CREATE UNIQUE INDEX "MarketingAutomationRun_automationId_leadId_key" ON "MarketingAutomationRun"("automationId", "leadId");

-- CreateIndex
CREATE INDEX "MarketingCampaign_status_scheduledAt_idx" ON "MarketingCampaign"("status", "scheduledAt");

-- CreateIndex
CREATE INDEX "MarketingLead_ownerId_stage_idx" ON "MarketingLead"("ownerId", "stage");

-- CreateIndex
CREATE INDEX "MarketingLead_nextFollowUpAt_idx" ON "MarketingLead"("nextFollowUpAt");

-- AddForeignKey
ALTER TABLE "MarketingCampaign" ADD CONSTRAINT "MarketingCampaign_audienceId_fkey" FOREIGN KEY ("audienceId") REFERENCES "MarketingAudience"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketingLead" ADD CONSTRAINT "MarketingLead_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "PlatformAdmin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketingLead" ADD CONSTRAINT "MarketingLead_demoRequestId_fkey" FOREIGN KEY ("demoRequestId") REFERENCES "DemoRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketingLead" ADD CONSTRAINT "MarketingLead_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketingLead" ADD CONSTRAINT "MarketingLead_sourceCampaignId_fkey" FOREIGN KEY ("sourceCampaignId") REFERENCES "MarketingCampaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketingActivity" ADD CONSTRAINT "MarketingActivity_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "MarketingLead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketingTask" ADD CONSTRAINT "MarketingTask_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "MarketingLead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketingTask" ADD CONSTRAINT "MarketingTask_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "PlatformAdmin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketingRecipient" ADD CONSTRAINT "MarketingRecipient_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "MarketingCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketingRecipient" ADD CONSTRAINT "MarketingRecipient_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "MarketingLead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketingAutomationRun" ADD CONSTRAINT "MarketingAutomationRun_automationId_fkey" FOREIGN KEY ("automationId") REFERENCES "MarketingAutomation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketingAutomationRun" ADD CONSTRAINT "MarketingAutomationRun_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "MarketingLead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Link existing demo/tenant records without treating a sales conversion as consent.
UPDATE "MarketingLead" l SET "demoRequestId" = d.id
FROM (SELECT DISTINCT ON (lower(email)) id, email FROM "DemoRequest" ORDER BY lower(email), "createdAt" DESC) d
WHERE lower(l.email) = lower(d.email);
UPDATE "MarketingLead" l SET "tenantId" = t.id, stage = 'TENANT_CREATED'
FROM "Tenant" t WHERE lower(l.email) = lower(t."adminEmail") AND t."deletedAt" IS NULL;
UPDATE "MarketingLead" SET stage = 'TENANT_CREATED', status = 'NOT_SUBSCRIBED' WHERE status = 'CONVERTED';
-- Earlier demo capture subscribed every enquiry automatically. No opt-in was recorded.
UPDATE "MarketingLead" SET status = 'NOT_SUBSCRIBED' WHERE source = 'DEMO_REQUEST' AND status = 'SUBSCRIBED' AND "consentAt" IS NULL;

-- System roles receive the new grants. Existing custom lead-manager grants are expanded by the access loader.
UPDATE "PlatformRole" SET "permissionKeys" = ARRAY(SELECT DISTINCT unnest("permissionKeys" || ARRAY[
  'marketing.create_leads', 'marketing.edit_leads', 'marketing.assign_leads', 'marketing.view_all_leads',
  'marketing.manage_tasks', 'marketing.export_leads', 'marketing.manage_audiences', 'marketing.approve', 'marketing.manage_automations'
]::text[])) WHERE id IN ('platform-owner', 'platform-administrator');
