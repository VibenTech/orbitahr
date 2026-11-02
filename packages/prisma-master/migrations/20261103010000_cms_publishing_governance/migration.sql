-- CreateEnum
CREATE TYPE "CmsRole" AS ENUM ('OWNER', 'EDITOR', 'PUBLISHER');

-- AlterTable
ALTER TABLE "PlatformAdmin" ADD COLUMN     "cmsRole" "CmsRole" NOT NULL DEFAULT 'EDITOR';

-- CreateTable
CREATE TABLE "CmsReview" (
    "target" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "state" TEXT NOT NULL,
    "submittedBy" TEXT,
    "reviewedBy" TEXT,
    "note" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CmsReview_pkey" PRIMARY KEY ("target")
);

-- CreateTable
CREATE TABLE "CmsActivity" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "version" INTEGER,
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CmsActivity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CmsPublicationJob" (
    "id" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "actorId" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CmsPublicationJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CmsDelivery" (
    "id" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttempt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "error" TEXT,
    "deliveredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CmsDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CmsRedirect" (
    "id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "statusCode" INTEGER NOT NULL DEFAULT 308,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CmsRedirect_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CmsActivity_target_createdAt_idx" ON "CmsActivity"("target", "createdAt");

-- CreateIndex
CREATE INDEX "CmsPublicationJob_state_dueAt_idx" ON "CmsPublicationJob"("state", "dueAt");

-- CreateIndex
CREATE INDEX "CmsDelivery_state_nextAttempt_idx" ON "CmsDelivery"("state", "nextAttempt");

-- CreateIndex
CREATE UNIQUE INDEX "CmsDelivery_target_version_key" ON "CmsDelivery"("target", "version");

-- CreateIndex
CREATE UNIQUE INDEX "CmsRedirect_source_key" ON "CmsRedirect"("source");


-- Preserve the prior publishing access of existing active platform administrators.
UPDATE "PlatformAdmin" SET "cmsRole" = 'OWNER';

-- Activity is append-only for the application database role.
CREATE FUNCTION cms_activity_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'CMS activity is immutable'; END;
$$;
CREATE TRIGGER cms_activity_no_update BEFORE UPDATE OR DELETE ON "CmsActivity"
FOR EACH ROW EXECUTE FUNCTION cms_activity_immutable();
