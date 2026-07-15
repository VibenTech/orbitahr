-- Disciplinary policy documents (Disciplinary → Policies) and employee perks
-- (Benefits → Perks). Both workspace-scoped, gated by existing RBAC modules.
CREATE TABLE "DisciplinaryPolicy" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT,
    "version" TEXT,
    "summary" TEXT,
    "steps" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    CONSTRAINT "DisciplinaryPolicy_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "DisciplinaryPolicy_workspaceId_idx" ON "DisciplinaryPolicy"("workspaceId");
ALTER TABLE "DisciplinaryPolicy" ADD CONSTRAINT "DisciplinaryPolicy_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "Perk" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "value" TEXT,
    "description" TEXT,
    "tone" TEXT NOT NULL DEFAULT 'primary',
    "icon" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    CONSTRAINT "Perk_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Perk_workspaceId_idx" ON "Perk"("workspaceId");
ALTER TABLE "Perk" ADD CONSTRAINT "Perk_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
