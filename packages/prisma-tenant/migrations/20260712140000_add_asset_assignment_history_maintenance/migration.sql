-- AlterTable: Asset — assignment metadata
ALTER TABLE "Asset"
  ADD COLUMN "assignedAt"           TIMESTAMP(3),
  ADD COLUMN "assignedByEmployeeId" TEXT,
  ADD COLUMN "expectedReturnDate"   DATE,
  ADD COLUMN "notes"                TEXT;

-- CreateTable: AssetHistory
CREATE TABLE "AssetHistory" (
  "id"             TEXT NOT NULL,
  "workspaceId"    TEXT NOT NULL,
  "assetId"        TEXT NOT NULL,
  "action"         TEXT NOT NULL,
  "employeeId"     TEXT,
  "byEmployeeId"   TEXT,
  "previousStatus" TEXT,
  "newStatus"      TEXT,
  "condition"      TEXT,
  "notes"          TEXT,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "AssetHistory_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AssetHistory_workspaceId_idx" ON "AssetHistory"("workspaceId");
CREATE INDEX "AssetHistory_assetId_createdAt_idx" ON "AssetHistory"("assetId", "createdAt");

-- CreateTable: AssetMaintenance
CREATE TABLE "AssetMaintenance" (
  "id"            TEXT NOT NULL,
  "workspaceId"   TEXT NOT NULL,
  "assetId"       TEXT NOT NULL,
  "type"          TEXT NOT NULL DEFAULT 'Repair',
  "status"        TEXT NOT NULL DEFAULT 'Scheduled',
  "scheduledDate" DATE,
  "completedDate" DATE,
  "cost"          INTEGER NOT NULL DEFAULT 0,
  "vendor"        TEXT,
  "notes"         TEXT,
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deletedAt"     TIMESTAMP(3),

  CONSTRAINT "AssetMaintenance_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AssetMaintenance_workspaceId_idx" ON "AssetMaintenance"("workspaceId");
CREATE INDEX "AssetMaintenance_assetId_idx" ON "AssetMaintenance"("assetId");

-- AddForeignKey
ALTER TABLE "AssetHistory" ADD CONSTRAINT "AssetHistory_assetId_fkey"
  FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AssetMaintenance" ADD CONSTRAINT "AssetMaintenance_assetId_fkey"
  FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
