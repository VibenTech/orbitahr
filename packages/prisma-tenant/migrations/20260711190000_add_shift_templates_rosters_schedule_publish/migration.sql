-- Add publishedAt to Schedule (real "Publish" action instead of a client-only toast)
ALTER TABLE "Schedule" ADD COLUMN "publishedAt" TIMESTAMP(3);

-- CreateTable ShiftTemplate
CREATE TABLE "ShiftTemplate" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "icon" TEXT NOT NULL DEFAULT 'Sun',
    "tone" TEXT NOT NULL DEFAULT 'primary',
    "cycleWeeks" INTEGER NOT NULL DEFAULT 1,
    "slots" JSONB NOT NULL DEFAULT '[]',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "ShiftTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable Roster
CREATE TABLE "Roster" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "departmentId" TEXT,
    "employeeIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "scheduleIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastAppliedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Roster_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ShiftTemplate_workspaceId_name_key" ON "ShiftTemplate"("workspaceId", "name");

-- CreateIndex
CREATE INDEX "ShiftTemplate_workspaceId_idx" ON "ShiftTemplate"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "Roster_workspaceId_name_key" ON "Roster"("workspaceId", "name");

-- CreateIndex
CREATE INDEX "Roster_workspaceId_idx" ON "Roster"("workspaceId");

-- CreateIndex
CREATE INDEX "Roster_departmentId_idx" ON "Roster"("departmentId");

-- AddForeignKey
ALTER TABLE "ShiftTemplate" ADD CONSTRAINT "ShiftTemplate_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Roster" ADD CONSTRAINT "Roster_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Roster" ADD CONSTRAINT "Roster_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;
