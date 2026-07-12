-- CreateTable: Space
CREATE TABLE "Space" (
  "id"          TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "name"        TEXT NOT NULL,
  "description" TEXT,
  "icon"        TEXT NOT NULL DEFAULT 'code',
  "color"       TEXT NOT NULL DEFAULT 'blue',
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deletedAt"   TIMESTAMP(3),

  CONSTRAINT "Space_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Space_workspaceId_idx" ON "Space"("workspaceId");

-- AlterTable: Project — add space, creator, kanban columns, task priorities
ALTER TABLE "Project"
  ADD COLUMN "spaceId"             TEXT,
  ADD COLUMN "createdByEmployeeId" TEXT,
  ADD COLUMN "kanbanColumns"       JSONB,
  ADD COLUMN "taskPriorities"      JSONB;
CREATE INDEX "Project_spaceId_idx" ON "Project"("spaceId");

-- CreateTable: Task
CREATE TABLE "Task" (
  "id"                  TEXT NOT NULL,
  "workspaceId"         TEXT NOT NULL,
  "projectId"           TEXT NOT NULL,
  "parentTaskId"        TEXT,
  "title"               TEXT NOT NULL,
  "description"         TEXT,
  "status"              TEXT NOT NULL DEFAULT 'TODO',
  "priority"            TEXT NOT NULL DEFAULT 'MEDIUM',
  "columnId"            TEXT,
  "position"            INTEGER NOT NULL DEFAULT 0,
  "taskNumber"          TEXT,
  "assigneeIds"         TEXT[] DEFAULT ARRAY[]::TEXT[],
  "tags"                TEXT[] DEFAULT ARRAY[]::TEXT[],
  "storyPoints"         INTEGER,
  "timeEstimate"        INTEGER,
  "timeSpent"           INTEGER,
  "startDate"           DATE,
  "dueDate"             DATE,
  "isComplete"          BOOLEAN NOT NULL DEFAULT false,
  "completedAt"         TIMESTAMP(3),
  "createdByEmployeeId" TEXT,
  "createdAt"           TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"           TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deletedAt"           TIMESTAMP(3),

  CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Task_workspaceId_idx" ON "Task"("workspaceId");
CREATE INDEX "Task_projectId_status_idx" ON "Task"("projectId", "status");
CREATE INDEX "Task_parentTaskId_idx" ON "Task"("parentTaskId");

-- CreateTable: TaskComment
CREATE TABLE "TaskComment" (
  "id"               TEXT NOT NULL,
  "taskId"           TEXT NOT NULL,
  "authorEmployeeId" TEXT,
  "content"          TEXT NOT NULL,
  "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deletedAt"        TIMESTAMP(3),

  CONSTRAINT "TaskComment_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "TaskComment_taskId_idx" ON "TaskComment"("taskId");

-- AddForeignKey
ALTER TABLE "Space" ADD CONSTRAINT "Space_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Project" ADD CONSTRAINT "Project_spaceId_fkey"
  FOREIGN KEY ("spaceId") REFERENCES "Space"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Project" ADD CONSTRAINT "Project_createdByEmployeeId_fkey"
  FOREIGN KEY ("createdByEmployeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Task" ADD CONSTRAINT "Task_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Task" ADD CONSTRAINT "Task_projectId_fkey"
  FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Task" ADD CONSTRAINT "Task_parentTaskId_fkey"
  FOREIGN KEY ("parentTaskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TaskComment" ADD CONSTRAINT "TaskComment_taskId_fkey"
  FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TaskComment" ADD CONSTRAINT "TaskComment_authorEmployeeId_fkey"
  FOREIGN KEY ("authorEmployeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;
