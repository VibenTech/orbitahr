-- Asset Management: enums, assets table, asset_history table

CREATE TYPE "AssetStatus" AS ENUM ('AVAILABLE', 'ASSIGNED', 'MAINTENANCE', 'RETIRED', 'LOST');
CREATE TYPE "AssetCondition" AS ENUM ('EXCELLENT', 'GOOD', 'FAIR', 'POOR', 'DAMAGED');

CREATE TABLE "assets" (
    "id"            TEXT NOT NULL,
    "assetTag"      TEXT NOT NULL,
    "name"          TEXT NOT NULL,
    "description"   TEXT,
    "category"      TEXT NOT NULL,
    "serialNumber"  TEXT,
    "purchaseDate"  TIMESTAMP(3),
    "purchasePrice" DECIMAL(12,2),
    "currentValue"  DECIMAL(12,2),
    "condition"     "AssetCondition" NOT NULL DEFAULT 'GOOD',
    "status"        "AssetStatus"    NOT NULL DEFAULT 'AVAILABLE',
    "location"      TEXT,
    "notes"         TEXT,
    "assignedToId"  TEXT,
    "assignedAt"    TIMESTAMP(3),
    "assignedById"  TEXT,
    "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assets_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "assets_assetTag_key" ON "assets"("assetTag");
CREATE INDEX "assets_status_idx"      ON "assets"("status");
CREATE INDEX "assets_category_idx"    ON "assets"("category");
CREATE INDEX "assets_assignedToId_idx" ON "assets"("assignedToId");

ALTER TABLE "assets"
    ADD CONSTRAINT "assets_assignedToId_fkey"  FOREIGN KEY ("assignedToId")  REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    ADD CONSTRAINT "assets_assignedById_fkey"  FOREIGN KEY ("assignedById")  REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "asset_history" (
    "id"             TEXT NOT NULL,
    "assetId"        TEXT NOT NULL,
    "action"         TEXT NOT NULL,
    "assignedToId"   TEXT,
    "assignedById"   TEXT,
    "previousStatus" "AssetStatus",
    "newStatus"      "AssetStatus",
    "notes"          TEXT,
    "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "asset_history_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "asset_history_assetId_idx" ON "asset_history"("assetId");

ALTER TABLE "asset_history"
    ADD CONSTRAINT "asset_history_assetId_fkey"      FOREIGN KEY ("assetId")      REFERENCES "assets"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT "asset_history_assignedToId_fkey"  FOREIGN KEY ("assignedToId")  REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    ADD CONSTRAINT "asset_history_assignedById_fkey"  FOREIGN KEY ("assignedById")  REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Grant access to the per-tenant app user (same pattern as prior migrations)
DO $$
DECLARE
  app_user TEXT;
BEGIN
  SELECT rolname INTO app_user
  FROM pg_roles
  WHERE rolsuper = false
    AND rolname NOT IN ('postgres', 'tenant_admin')
    AND rolname LIKE '%_user'
  LIMIT 1;

  IF app_user IS NOT NULL THEN
    EXECUTE format(
      'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE assets, asset_history TO %I',
      app_user
    );
  END IF;
END $$;
