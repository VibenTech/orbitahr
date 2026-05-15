-- Messaging read receipts, department/project channels, performance reviews, employee documents.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'PerformanceCycleStatus') THEN
    CREATE TYPE "PerformanceCycleStatus" AS ENUM ('DRAFT', 'ACTIVE', 'CLOSED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'PerformanceGoalStatus') THEN
    CREATE TYPE "PerformanceGoalStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ReviewAssignmentStatus') THEN
    CREATE TYPE "ReviewAssignmentStatus" AS ENUM ('PENDING', 'SUBMITTED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ReviewerRelationship') THEN
    CREATE TYPE "ReviewerRelationship" AS ENUM ('SELF', 'MANAGER', 'PEER', 'DIRECT_REPORT');
  END IF;
END $$;

ALTER TABLE "groups" ADD COLUMN IF NOT EXISTS "channelType" TEXT NOT NULL DEFAULT 'CUSTOM';
ALTER TABLE "groups" ADD COLUMN IF NOT EXISTS "departmentId" TEXT;
ALTER TABLE "groups" ADD COLUMN IF NOT EXISTS "projectId" TEXT;

CREATE INDEX IF NOT EXISTS "groups_departmentId_idx" ON "groups"("departmentId");
CREATE INDEX IF NOT EXISTS "groups_projectId_idx" ON "groups"("projectId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'groups_departmentId_fkey'
  ) THEN
    ALTER TABLE "groups" ADD CONSTRAINT "groups_departmentId_fkey"
      FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'groups_projectId_fkey'
  ) THEN
    ALTER TABLE "groups" ADD CONSTRAINT "groups_projectId_fkey"
      FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "message_reads" (
  "id"        TEXT NOT NULL,
  "messageId" TEXT NOT NULL,
  "userId"    TEXT NOT NULL,
  "readAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "message_reads_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "message_reads_messageId_userId_key" ON "message_reads"("messageId", "userId");
CREATE INDEX IF NOT EXISTS "message_reads_userId_idx" ON "message_reads"("userId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'message_reads_messageId_fkey') THEN
    ALTER TABLE "message_reads" ADD CONSTRAINT "message_reads_messageId_fkey"
      FOREIGN KEY ("messageId") REFERENCES "messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'message_reads_userId_fkey') THEN
    ALTER TABLE "message_reads" ADD CONSTRAINT "message_reads_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "performance_rating_scales" (
  "id"        TEXT NOT NULL,
  "name"      TEXT NOT NULL,
  "levels"    JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "performance_rating_scales_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "performance_cycles" (
  "id"              TEXT NOT NULL,
  "name"            TEXT NOT NULL,
  "description"     TEXT,
  "startsAt"        TIMESTAMP(3) NOT NULL,
  "endsAt"          TIMESTAMP(3) NOT NULL,
  "status"          "PerformanceCycleStatus" NOT NULL DEFAULT 'DRAFT',
  "ratingScaleId"   TEXT,
  "allowPeerReview" BOOLEAN NOT NULL DEFAULT true,
  "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"       TIMESTAMP(3) NOT NULL,
  CONSTRAINT "performance_cycles_pkey" PRIMARY KEY ("id")
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'performance_cycles_ratingScaleId_fkey') THEN
    ALTER TABLE "performance_cycles" ADD CONSTRAINT "performance_cycles_ratingScaleId_fkey"
      FOREIGN KEY ("ratingScaleId") REFERENCES "performance_rating_scales"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "performance_goals" (
  "id"          TEXT NOT NULL,
  "cycleId"     TEXT NOT NULL,
  "userId"      TEXT NOT NULL,
  "title"       TEXT NOT NULL,
  "description" TEXT,
  "target"      TEXT,
  "status"      "PerformanceGoalStatus" NOT NULL DEFAULT 'NOT_STARTED',
  "dueDate"     TIMESTAMP(3),
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"   TIMESTAMP(3) NOT NULL,
  CONSTRAINT "performance_goals_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "performance_goals_cycleId_userId_idx" ON "performance_goals"("cycleId", "userId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'performance_goals_cycleId_fkey') THEN
    ALTER TABLE "performance_goals" ADD CONSTRAINT "performance_goals_cycleId_fkey"
      FOREIGN KEY ("cycleId") REFERENCES "performance_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'performance_goals_userId_fkey') THEN
    ALTER TABLE "performance_goals" ADD CONSTRAINT "performance_goals_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "performance_review_assignments" (
  "id"             TEXT NOT NULL,
  "cycleId"        TEXT NOT NULL,
  "subjectUserId"  TEXT NOT NULL,
  "reviewerUserId" TEXT NOT NULL,
  "relationship"   "ReviewerRelationship" NOT NULL,
  "status"         "ReviewAssignmentStatus" NOT NULL DEFAULT 'PENDING',
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL,
  CONSTRAINT "performance_review_assignments_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "performance_review_assignments_cycleId_subjectUserId_reviewerUserId_key"
  ON "performance_review_assignments"("cycleId", "subjectUserId", "reviewerUserId");
CREATE INDEX IF NOT EXISTS "performance_review_assignments_subjectUserId_idx" ON "performance_review_assignments"("subjectUserId");
CREATE INDEX IF NOT EXISTS "performance_review_assignments_reviewerUserId_idx" ON "performance_review_assignments"("reviewerUserId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'performance_review_assignments_cycleId_fkey') THEN
    ALTER TABLE "performance_review_assignments" ADD CONSTRAINT "performance_review_assignments_cycleId_fkey"
      FOREIGN KEY ("cycleId") REFERENCES "performance_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'performance_review_assignments_subjectUserId_fkey') THEN
    ALTER TABLE "performance_review_assignments" ADD CONSTRAINT "performance_review_assignments_subjectUserId_fkey"
      FOREIGN KEY ("subjectUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'performance_review_assignments_reviewerUserId_fkey') THEN
    ALTER TABLE "performance_review_assignments" ADD CONSTRAINT "performance_review_assignments_reviewerUserId_fkey"
      FOREIGN KEY ("reviewerUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "performance_review_responses" (
  "id"              TEXT NOT NULL,
  "assignmentId"    TEXT NOT NULL,
  "criterionScores" JSONB,
  "overallRating"   INTEGER,
  "strengths"       TEXT,
  "improvements"    TEXT,
  "submittedAt"     TIMESTAMP(3),
  "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"       TIMESTAMP(3) NOT NULL,
  CONSTRAINT "performance_review_responses_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "performance_review_responses_assignmentId_key" ON "performance_review_responses"("assignmentId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'performance_review_responses_assignmentId_fkey') THEN
    ALTER TABLE "performance_review_responses" ADD CONSTRAINT "performance_review_responses_assignmentId_fkey"
      FOREIGN KEY ("assignmentId") REFERENCES "performance_review_assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "employee_documents" (
  "id"           TEXT NOT NULL,
  "userId"       TEXT NOT NULL,
  "category"     TEXT NOT NULL,
  "title"        TEXT NOT NULL,
  "fileUrl"      TEXT NOT NULL,
  "objectKey"    TEXT,
  "mimeType"     TEXT,
  "sizeBytes"    INTEGER,
  "uploadedById" TEXT NOT NULL,
  "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_documents_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "employee_documents_userId_idx" ON "employee_documents"("userId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employee_documents_userId_fkey') THEN
    ALTER TABLE "employee_documents" ADD CONSTRAINT "employee_documents_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employee_documents_uploadedById_fkey') THEN
    ALTER TABLE "employee_documents" ADD CONSTRAINT "employee_documents_uploadedById_fkey"
      FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
