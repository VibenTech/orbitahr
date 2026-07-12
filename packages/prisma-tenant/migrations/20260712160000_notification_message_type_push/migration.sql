-- AlterTable: Notification — body → message, add type, category → text, archivedAt
ALTER TABLE "Notification" ADD COLUMN "message" TEXT;
UPDATE "Notification" SET "message" = "body" WHERE "message" IS NULL;
ALTER TABLE "Notification" ALTER COLUMN "message" SET NOT NULL;
ALTER TABLE "Notification" DROP COLUMN "body";

ALTER TABLE "Notification" ADD COLUMN "type" TEXT NOT NULL DEFAULT 'info';
ALTER TABLE "Notification" ADD COLUMN "archivedAt" TIMESTAMP(3);

-- category: enum → text
ALTER TABLE "Notification" ALTER COLUMN "category" DROP DEFAULT;
ALTER TABLE "Notification" ALTER COLUMN "category" TYPE TEXT USING lower("category"::text);
ALTER TABLE "Notification" ALTER COLUMN "category" SET DEFAULT 'general';

-- Index for archive filtering
CREATE INDEX "Notification_userId_archivedAt_idx" ON "Notification"("userId", "archivedAt");

-- CreateTable: PushSubscription
CREATE TABLE "PushSubscription" (
  "id"        TEXT NOT NULL,
  "userId"    TEXT NOT NULL,
  "endpoint"  TEXT NOT NULL,
  "p256dh"    TEXT NOT NULL,
  "auth"      TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");
CREATE INDEX "PushSubscription_userId_idx" ON "PushSubscription"("userId");

ALTER TABLE "PushSubscription" ADD CONSTRAINT "PushSubscription_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
