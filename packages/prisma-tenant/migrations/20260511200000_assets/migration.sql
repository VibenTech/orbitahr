-- Asset Management: enums, assets table, asset_history table
-- Idempotent: safe to run even if db push already created these objects.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'AssetStatus') THEN
    CREATE TYPE "AssetStatus" AS ENUM ('AVAILABLE', 'ASSIGNED', 'MAINTENANCE', 'RETIRED', 'LOST');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'AssetCondition') THEN
    CREATE TYPE "AssetCondition" AS ENUM ('EXCELLENT', 'GOOD', 'FAIR', 'POOR', 'DAMAGED');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "assets" (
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

CREATE UNIQUE INDEX IF NOT EXISTS "assets_assetTag_key"      ON "assets"("assetTag");
CREATE INDEX        IF NOT EXISTS "assets_status_idx"        ON "assets"("status");
CREATE INDEX        IF NOT EXISTS "assets_category_idx"      ON "assets"("category");
CREATE INDEX        IF NOT EXISTS "assets_assignedToId_idx"  ON "assets"("assignedToId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'assets_assignedToId_fkey') THEN
    ALTER TABLE "assets"
      ADD CONSTRAINT "assets_assignedToId_fkey"
      FOREIGN KEY ("assignedToId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'assets_assignedById_fkey') THEN
    ALTER TABLE "assets"
      ADD CONSTRAINT "assets_assignedById_fkey"
      FOREIGN KEY ("assignedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "asset_history" (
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

CREATE INDEX IF NOT EXISTS "asset_history_assetId_idx" ON "asset_history"("assetId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'asset_history_assetId_fkey') THEN
    ALTER TABLE "asset_history"
      ADD CONSTRAINT "asset_history_assetId_fkey"
      FOREIGN KEY ("assetId") REFERENCES "assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'asset_history_assignedToId_fkey') THEN
    ALTER TABLE "asset_history"
      ADD CONSTRAINT "asset_history_assignedToId_fkey"
      FOREIGN KEY ("assignedToId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'asset_history_assignedById_fkey') THEN
    ALTER TABLE "asset_history"
      ADD CONSTRAINT "asset_history_assignedById_fkey"
      FOREIGN KEY ("assignedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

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
