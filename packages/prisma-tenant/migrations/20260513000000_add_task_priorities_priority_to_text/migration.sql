-- Add taskPriorities JSON column to projects
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "taskPriorities" JSONB NOT NULL DEFAULT '[]';

-- Seed default priorities for existing projects
UPDATE "projects"
SET "taskPriorities" = '[{"id":"URGENT","label":"Urgent","color":"red","position":0},{"id":"HIGH","label":"High","color":"orange","position":1},{"id":"MEDIUM","label":"Medium","color":"blue","position":2},{"id":"LOW","label":"Low","color":"gray","position":3}]'::jsonb
WHERE "taskPriorities" = '[]'::jsonb;

-- Change tasks.priority from TaskPriority enum to TEXT
ALTER TABLE "tasks" ALTER COLUMN "priority" DROP DEFAULT;
ALTER TABLE "tasks" ALTER COLUMN "priority" TYPE TEXT USING "priority"::TEXT;
ALTER TABLE "tasks" ALTER COLUMN "priority" SET DEFAULT 'MEDIUM';

-- Drop the TaskPriority enum (no longer needed)
DROP TYPE IF EXISTS "TaskPriority";
