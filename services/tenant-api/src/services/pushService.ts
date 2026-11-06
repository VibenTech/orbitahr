import webpush from 'web-push';
import type { PrismaClient } from '@prisma/tenant-client';

if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT ?? 'mailto:admin@orbitahr.app',
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY,
  );
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
}

class PushService {
  private readonly enabled = !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

  async sendToUser(userId: string, payload: PushPayload, db: PrismaClient): Promise<void> {
    if (!this.enabled) return;
    const subs = await db.pushSubscription.findMany({ where: { userId } });
    await Promise.all(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            JSON.stringify(payload),
          );
        } catch (err: any) {
          // 410 Gone / 404 means the subscription is no longer valid — clean it up.
          if (err?.statusCode === 410 || err?.statusCode === 404) {
            await db.pushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
          }
        }
      }),
    );
  }

  async sendToMany(userIds: string[], payload: PushPayload, db: PrismaClient): Promise<void> {
    if (!this.enabled || userIds.length === 0) return;
    const subs = await db.pushSubscription.findMany({ where: { userId: { in: userIds } } });
    await Promise.all(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            JSON.stringify(payload),
          );
        } catch (err: any) {
          if (err?.statusCode === 410 || err?.statusCode === 404) {
            await db.pushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
          }
        }
      }),
    );
  }

  async subscribe(
    userId: string,
    endpoint: string,
    p256dh: string,
    auth: string,
    db: PrismaClient,
  ): Promise<void> {
    await db.pushSubscription.upsert({
      where: { endpoint },
      create: { userId, endpoint, p256dh, auth },
      update: { userId },
    });
  }

  /** Removes the caller's own subscription for this endpoint — never another user's. */
  async unsubscribe(userId: string, endpoint: string, db: PrismaClient): Promise<void> {
    await db.pushSubscription.deleteMany({ where: { endpoint, userId } }).catch(() => {});
  }
}

export const pushService = new PushService();
