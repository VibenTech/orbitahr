-- AlterTable: make cycle_id nullable on performance_goals to support standalone OKRs not tied to a review cycle
ALTER TABLE "performance_goals" ALTER COLUMN "cycleId" DROP NOT NULL;

-- AlterForeignKey: change ON DELETE CASCADE → SET NULL so deleting a cycle doesn't remove goals
ALTER TABLE "performance_goals" DROP CONSTRAINT IF EXISTS "performance_goals_cycleId_fkey";
ALTER TABLE "performance_goals" ADD CONSTRAINT "performance_goals_cycleId_fkey"
  FOREIGN KEY ("cycleId") REFERENCES "performance_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
