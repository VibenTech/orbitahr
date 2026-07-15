-- Add Message.workspaceId (the chat isolation boundary — see C-4 in the audit).
-- The column is required, so existing rows must be backfilled before the NOT
-- NULL constraint. Prisma cannot express a data backfill, so this migration is
-- hand-written: add nullable -> backfill -> enforce NOT NULL -> FK + index.

-- 1. Add the column nullable so the backfill can populate it.
ALTER TABLE "Message" ADD COLUMN "workspaceId" TEXT;

-- 2. Group messages inherit their group's workspace (unambiguous).
UPDATE "Message" m
   SET "workspaceId" = g."workspaceId"
  FROM "Group" g
 WHERE m."groupId" = g."id"
   AND m."workspaceId" IS NULL;

-- 3. Direct messages inherit the sender's DEFAULT active membership.
UPDATE "Message" m
   SET "workspaceId" = wm."workspaceId"
  FROM "WorkspaceMembership" wm
 WHERE m."workspaceId" IS NULL
   AND wm."userId" = m."senderId"
   AND wm."status" = 'ACTIVE'
   AND wm."deletedAt" IS NULL
   AND wm."isDefault" = true;

-- 4. Fallback: any active membership of the sender (oldest first) for messages
--    whose sender has no default membership.
UPDATE "Message" m
   SET "workspaceId" = sub."workspaceId"
  FROM (
    SELECT DISTINCT ON (wm."userId") wm."userId", wm."workspaceId"
      FROM "WorkspaceMembership" wm
     WHERE wm."status" = 'ACTIVE' AND wm."deletedAt" IS NULL
     ORDER BY wm."userId", wm."joinedAt" ASC
  ) sub
 WHERE m."workspaceId" IS NULL
   AND sub."userId" = m."senderId";

-- 5. Any message still unresolved has a sender with no workspace membership at
--    all — it is unreachable through the app. Remove it rather than block the
--    NOT NULL constraint.
DELETE FROM "Message" WHERE "workspaceId" IS NULL;

-- 6. Enforce the constraint now that every row is populated.
ALTER TABLE "Message" ALTER COLUMN "workspaceId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "Message_workspaceId_idx" ON "Message"("workspaceId");

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
