import type { PrismaClient } from '@prisma/tenant-client';

export class NotificationService {
  create(userId: string, title: string, message: string, db: PrismaClient) {
    return db.inAppNotification.create({
      data: { userId, title, message },
    });
  }

  async listForUser(
    userId: string,
    page = 1,
    limit = 20,
    db: PrismaClient,
  ): Promise<{ items: unknown[]; total: number; unreadCount: number; page: number; limit: number; totalPages: number }> {
    const skip = (page - 1) * limit;
    let items: unknown[], total: number, unreadCount: number;
    try {
      [items, total, unreadCount] = await Promise.all([
        db.inAppNotification.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
        db.inAppNotification.count({ where: { userId } }),
        db.inAppNotification.count({ where: { userId, isRead: false } }),
      ]);
    } catch (err) {
      console.error('[NotificationService] listForUser failed:', err);
      return { items: [], total: 0, unreadCount: 0, page, limit, totalPages: 0 };
    }
    return { items, total, unreadCount, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async markAsRead(userId: string, id: string, db: PrismaClient): Promise<void> {
    const result = await db.inAppNotification.updateMany({
      where: { id, userId },
      data: { isRead: true },
    });
    if (result.count === 0) {
      throw new Error('Notification not found');
    }
  }

  markAllRead(userId: string, db: PrismaClient) {
    return db.inAppNotification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  }

  async deleteForUser(userId: string, id: string, db: PrismaClient): Promise<void> {
    const result = await db.inAppNotification.deleteMany({
      where: { id, userId },
    });
    if (result.count === 0) {
      throw new Error('Notification not found');
    }
  }

  /** In-app alert for messaging (feature: communication). */
  createCommunicationAlert(userId: string, title: string, message: string, actionUrl: string, db: PrismaClient) {
    return db.inAppNotification.create({
      data: {
        userId,
        title,
        message,
        category: 'communication',
        type: 'info',
        actionUrl,
      },
    });
  }
}
