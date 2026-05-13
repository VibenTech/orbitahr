-- AddColumn: positions.permissions (text array, default empty)
ALTER TABLE "positions" ADD COLUMN "permissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
