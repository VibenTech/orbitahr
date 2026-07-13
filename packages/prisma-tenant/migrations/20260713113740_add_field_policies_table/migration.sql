-- CreateTable
CREATE TABLE "field_policies" (
    "id" TEXT NOT NULL,
    "module" "RbacModule" NOT NULL,
    "field" TEXT NOT NULL,
    "readKeys" JSONB NOT NULL DEFAULT '[]',
    "writeKeys" JSONB NOT NULL DEFAULT '[]',
    "minAction" "PermissionAction" NOT NULL DEFAULT 'VIEW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "field_policies_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "field_policies_module_idx" ON "field_policies"("module");

-- CreateIndex
CREATE UNIQUE INDEX "field_policies_module_field_key" ON "field_policies"("module", "field");
