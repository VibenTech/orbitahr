-- AlterTable: CompliancePolicy — audit-tracking metadata
ALTER TABLE "CompliancePolicy"
  ADD COLUMN "frequency"     TEXT,
  ADD COLUMN "description"   TEXT,
  ADD COLUMN "requirements"  TEXT,
  ADD COLUMN "lastCheckedAt" TIMESTAMP(3);

-- CreateTable: ComplianceDocument
CREATE TABLE "ComplianceDocument" (
  "id"          TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "name"        TEXT NOT NULL,
  "docType"     TEXT NOT NULL DEFAULT 'PDF',
  "category"    TEXT,
  "fileUrl"     TEXT,
  "sizeLabel"   TEXT,
  "status"      TEXT NOT NULL DEFAULT 'Active',
  "expiresAt"   DATE,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"   TIMESTAMP(3) NOT NULL,
  "deletedAt"   TIMESTAMP(3),

  CONSTRAINT "ComplianceDocument_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ComplianceDocument_workspaceId_status_idx" ON "ComplianceDocument"("workspaceId", "status");

-- CreateTable: ComplianceTraining
CREATE TABLE "ComplianceTraining" (
  "id"             TEXT NOT NULL,
  "workspaceId"    TEXT NOT NULL,
  "name"           TEXT NOT NULL,
  "category"       TEXT,
  "mandatory"      BOOLEAN NOT NULL DEFAULT false,
  "assignedCount"  INTEGER NOT NULL DEFAULT 0,
  "completedCount" INTEGER NOT NULL DEFAULT 0,
  "dueDate"        DATE,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL,
  "deletedAt"      TIMESTAMP(3),

  CONSTRAINT "ComplianceTraining_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ComplianceTraining_workspaceId_idx" ON "ComplianceTraining"("workspaceId");

-- CreateTable: EmployeeCertification
CREATE TABLE "EmployeeCertification" (
  "id"           TEXT NOT NULL,
  "workspaceId"  TEXT NOT NULL,
  "userId"       TEXT,
  "employeeName" TEXT NOT NULL,
  "name"         TEXT NOT NULL,
  "issuer"       TEXT,
  "issuedAt"     DATE,
  "expiresAt"    DATE,
  "status"       TEXT NOT NULL DEFAULT 'Valid',
  "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"    TIMESTAMP(3) NOT NULL,
  "deletedAt"    TIMESTAMP(3),

  CONSTRAINT "EmployeeCertification_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "EmployeeCertification_workspaceId_status_idx" ON "EmployeeCertification"("workspaceId", "status");

-- CreateTable: AuditFinding
CREATE TABLE "AuditFinding" (
  "id"          TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "title"       TEXT NOT NULL,
  "category"    TEXT,
  "severity"    TEXT NOT NULL DEFAULT 'Medium',
  "status"      TEXT NOT NULL DEFAULT 'Open',
  "ownerId"     TEXT,
  "ownerName"   TEXT,
  "dueDate"     DATE,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"   TIMESTAMP(3) NOT NULL,
  "deletedAt"   TIMESTAMP(3),

  CONSTRAINT "AuditFinding_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AuditFinding_workspaceId_status_idx" ON "AuditFinding"("workspaceId", "status");

-- CreateTable: ComplianceReport
CREATE TABLE "ComplianceReport" (
  "id"            TEXT NOT NULL,
  "workspaceId"   TEXT NOT NULL,
  "title"         TEXT NOT NULL,
  "period"        TEXT,
  "findingsCount" INTEGER NOT NULL DEFAULT 0,
  "status"        TEXT NOT NULL DEFAULT 'Draft',
  "fileUrl"       TEXT,
  "generatedAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"     TIMESTAMP(3) NOT NULL,
  "deletedAt"     TIMESTAMP(3),

  CONSTRAINT "ComplianceReport_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ComplianceReport_workspaceId_idx" ON "ComplianceReport"("workspaceId");

-- AddForeignKey
ALTER TABLE "ComplianceDocument"    ADD CONSTRAINT "ComplianceDocument_workspaceId_fkey"    FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ComplianceTraining"    ADD CONSTRAINT "ComplianceTraining_workspaceId_fkey"    FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EmployeeCertification" ADD CONSTRAINT "EmployeeCertification_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuditFinding"          ADD CONSTRAINT "AuditFinding_workspaceId_fkey"          FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ComplianceReport"      ADD CONSTRAINT "ComplianceReport_workspaceId_fkey"      FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
