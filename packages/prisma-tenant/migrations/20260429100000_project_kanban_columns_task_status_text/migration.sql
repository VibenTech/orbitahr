-- Add kanbanColumns JSON column to projects (default empty array)
ALTER TABLE "projects" ADD COLUMN "kanbanColumns" JSONB NOT NULL DEFAULT '[]';

-- Seed default Kanban columns for every existing project that has none
UPDATE "projects"
SET "kanbanColumns" = '[
  {"id":"TODO",        "label":"To Do",      "color":"gray",   "position":0},
  {"id":"IN_PROGRESS", "label":"In Progress","color":"blue",   "position":1},
  {"id":"REVIEW",      "label":"Review",     "color":"yellow", "position":2},
  {"id":"COMPLETED",   "label":"Done",       "color":"green",  "position":3}
]'::jsonb
WHERE "kanbanColumns" = '[]'::jsonb;

-- Change Task.status from the TaskStatus enum to plain TEXT
-- preserving existing values (they already match the new string IDs)
ALTER TABLE "tasks" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "tasks" ALTER COLUMN "status" TYPE TEXT USING "status"::TEXT;
ALTER TABLE "tasks" ALTER COLUMN "status" SET DEFAULT 'TODO';

-- Drop the now-unused TaskStatus enum (safe — no other table uses it)
DROP TYPE IF EXISTS "TaskStatus";
