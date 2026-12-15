import type { PrismaClient } from '@prisma/tenant-client';
import { membersOfAudience } from '../utils/audience';
import { NotificationService } from './notificationService';

const notificationService = new NotificationService();

/** A post this long past its date (the server was down, say) is published without a late alert. */
const NOTIFY_WITHIN_MS = 24 * 60 * 60 * 1000;

export interface LivePost {
  title: string;
  audience: string;
  workspaceId: string;
  authorId: string | null;
}

/** Tell the post's audience (except `exceptUserId`) that it is live. */
export async function notifyAudience(post: Omit<LivePost, 'authorId'>, exceptUserId: string | null, db: PrismaClient): Promise<void> {
  const users = await db.user.findMany({
    where: { ...(exceptUserId ? { id: { not: exceptUserId } } : {}), ...membersOfAudience(post.audience, post.workspaceId) },
    select: { id: true },
  });
  await notificationService.announcementPublished(users.map((u) => u.id), post.title, db);
}

/**
 * Publish every scheduled post whose date has arrived and notify its audience.
 * The status change is the claim: when two servers run this at once, only the one
 * that moves the row out of SCHEDULED notifies. Returns how many went live.
 */
export async function publishDueAnnouncements(db: PrismaClient, now: Date = new Date()): Promise<number> {
  const due = await db.announcement.findMany({
    where: { status: 'SCHEDULED', publishDate: { lte: now }, deletedAt: null },
    select: { id: true, title: true, audience: true, workspaceId: true, authorId: true, publishDate: true },
  });
  let published = 0;
  for (const post of due) {
    const { count } = await db.announcement.updateMany({
      where: { id: post.id, status: 'SCHEDULED', publishDate: { lte: now }, deletedAt: null },
      data: { status: 'PUBLISHED' },
    });
    if (count === 0) continue;
    published += 1;
    if (now.getTime() - post.publishDate.getTime() <= NOTIFY_WITHIN_MS) await notifyAudience(post, post.authorId, db);
  }
  return published;
}
