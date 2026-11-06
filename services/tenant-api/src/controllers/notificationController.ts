import type { Request, Response } from 'express';
import { NotificationService } from '../services/notificationService';
import { pushService } from '../services/pushService';
import { sendResponse } from '../utils/response';
import { publicHttpErrorMessage, publicServerErrorMessage } from '../utils/publicError';
import { getDb } from '../utils/getDb';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

const notificationService = new NotificationService();

/* Field-level read policy — maps the Role Builder's catalog field ids (rbac.ts)
   to the raw Notification model keys returned by listForUser. */
const NOTIFICATIONS_READ_MAP: Record<string, readonly string[]> = {
  title: ['title'],
  body: ['message'],
  category: ['category'],
  time: ['createdAt'],
  read: ['isRead'],
};
// Structural keys the UI needs regardless of field restrictions.
const NOTIFICATIONS_READ_ALWAYS_KEEP = [
  'id', 'userId', 'type', 'icon', 'actionUrl', 'archivedAt', 'updatedAt', 'deletedAt',
] as const;

function paramString(v: string | string[] | undefined): string | undefined {
  if (v === undefined) return undefined;
  return Array.isArray(v) ? v[0] : v;
}

export class NotificationController {
  list = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        sendResponse(res, 401, 'Unauthorized');
        return;
      }
      const page = Math.max(1, parseInt(paramString(req.query['page'] as string | undefined) ?? '1') || 1);
      const limit = Math.min(100, Math.max(1, parseInt(paramString(req.query['limit'] as string | undefined) ?? '20') || 20));
      const result = await notificationService.listForUser(userId, page, limit, getDb(req));
      const rule = expandFieldRule(getFieldRule(req, 'notifications', 'view'), NOTIFICATIONS_READ_MAP);
      const filtered = {
        ...result,
        items: filterFields(result.items as object[], rule, NOTIFICATIONS_READ_ALWAYS_KEEP),
      };
      sendResponse(res, 200, 'Notifications retrieved successfully', filtered);
    } catch (error) {
      sendResponse(res, 500, publicServerErrorMessage(error, 'Failed to list notifications'));
    }
  };

  markRead = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      const id = paramString(req.params['id']);
      if (!userId || !id) {
        sendResponse(res, 400, 'Missing notification id');
        return;
      }
      await notificationService.markAsRead(userId, id, getDb(req));
      sendResponse(res, 200, 'Notification marked as read', { id });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to update notification';
      const status = msg === 'Notification not found' ? 404 : 500;
      sendResponse(res, status, publicHttpErrorMessage(error, status, 'Failed to update notification'));
    }
  };

  markAllRead = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        sendResponse(res, 401, 'Unauthorized');
        return;
      }
      await notificationService.markAllRead(userId, getDb(req));
      sendResponse(res, 200, 'All notifications marked as read');
    } catch (error) {
      sendResponse(res, 500, publicServerErrorMessage(error, 'Failed to mark all as read'));
    }
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      const id = paramString(req.params['id']);
      if (!userId || !id) {
        sendResponse(res, 400, 'Missing notification id');
        return;
      }
      await notificationService.deleteForUser(userId, id, getDb(req));
      sendResponse(res, 200, 'Notification deleted', { id });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to delete notification';
      const status = msg === 'Notification not found' ? 404 : 500;
      sendResponse(res, status, publicHttpErrorMessage(error, status, 'Failed to delete notification'));
    }
  };

  /** GET /api/notifications/unread-count — lightweight count for badge polling. */
  unreadCount = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) { sendResponse(res, 401, 'Unauthorized'); return; }
      const count = await notificationService.unreadCount(userId, getDb(req));
      sendResponse(res, 200, 'Unread count', { count });
    } catch (error) {
      sendResponse(res, 500, publicServerErrorMessage(error, 'Failed to get unread count'));
    }
  };

  /** GET /api/notifications/stats — KPI counts (unread / today / week / archived). */
  stats = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) { sendResponse(res, 401, 'Unauthorized'); return; }
      const stats = await notificationService.stats(userId, getDb(req));
      sendResponse(res, 200, 'Notification stats', stats);
    } catch (error) {
      sendResponse(res, 500, publicServerErrorMessage(error, 'Failed to get stats'));
    }
  };

  /** PUT /api/notifications/:id/archive — archive (or unarchive with ?undo=1). */
  archive = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      const id = paramString(req.params['id']);
      if (!userId || !id) { sendResponse(res, 400, 'Missing notification id'); return; }
      const undo = paramString(req.query['undo'] as string | undefined) === '1';
      await notificationService.setArchived(userId, id, !undo, getDb(req));
      sendResponse(res, 200, undo ? 'Notification unarchived' : 'Notification archived', { id });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to archive';
      const status = msg === 'Notification not found' ? 404 : 500;
      sendResponse(res, status, publicHttpErrorMessage(error, status, 'Failed to archive notification'));
    }
  };

  /** PUT /api/notifications/archive-read — archive all read notifications. */
  archiveAllRead = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) { sendResponse(res, 401, 'Unauthorized'); return; }
      const count = await notificationService.archiveAllRead(userId, getDb(req));
      sendResponse(res, 200, 'Read notifications archived', { count });
    } catch (error) {
      sendResponse(res, 500, publicServerErrorMessage(error, 'Failed to archive'));
    }
  };

  /** GET /api/notifications/vapid-key — public VAPID key for browser push subscription. */
  vapidKey = (_req: Request, res: Response): void => {
    const key = process.env.VAPID_PUBLIC_KEY;
    if (!key) {
      sendResponse(res, 503, 'Push notifications are not configured');
      return;
    }
    sendResponse(res, 200, 'VAPID public key', { key });
  };

  /** POST /api/notifications/subscribe — register a browser push subscription. */
  subscribe = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) { sendResponse(res, 401, 'Unauthorized'); return; }
      const { endpoint, p256dh, auth } = (req.body ?? {}) as { endpoint?: string; p256dh?: string; auth?: string };
      if (!endpoint || !p256dh || !auth) {
        sendResponse(res, 400, 'Missing endpoint, p256dh, or auth');
        return;
      }
      await pushService.subscribe(userId, endpoint, p256dh, auth, getDb(req));
      sendResponse(res, 200, 'Push subscription saved');
    } catch (error) {
      sendResponse(res, 500, publicServerErrorMessage(error, 'Failed to save push subscription'));
    }
  };

  /** DELETE /api/notifications/subscribe — unregister a push subscription. */
  unsubscribe = async (req: Request, res: Response): Promise<void> => {
    try {
      const { endpoint } = (req.body ?? {}) as { endpoint?: string };
      if (!endpoint) { sendResponse(res, 400, 'Missing endpoint'); return; }
      await pushService.unsubscribe(req.user!.userId, endpoint, getDb(req));
      sendResponse(res, 200, 'Push subscription removed');
    } catch (error) {
      sendResponse(res, 500, publicServerErrorMessage(error, 'Failed to remove push subscription'));
    }
  };

  /**
   * GET /api/notifications/stream — Server-Sent Events endpoint.
   * Sends `{"count": N}` immediately and every 25 seconds.
   * The frontend EventSource connection keeps the bell badge in sync
   * without polling every notification object.
   */
  stream = async (req: Request, res: Response): Promise<void> => {
    const userId = req.user?.userId;
    if (!userId) { res.status(401).end(); return; }

    const db = getDb(req);

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // disable nginx buffering
    res.flushHeaders();

    const send = async () => {
      try {
        const count = await notificationService.unreadCount(userId, db);
        res.write(`data: ${JSON.stringify({ count })}\n\n`);
      } catch { /* ignore transient db errors */ }
    };

    // Push immediately then on interval
    await send();

    const INACTIVITY_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes
    let interval: ReturnType<typeof setInterval>;
    let inactivityTimer = setTimeout(() => { clearInterval(interval); res.end(); }, INACTIVITY_TIMEOUT_MS);
    const resetInactivity = () => {
      clearTimeout(inactivityTimer);
      inactivityTimer = setTimeout(() => { clearInterval(interval); res.end(); }, INACTIVITY_TIMEOUT_MS);
    };

    interval = setInterval(async () => { await send(); resetInactivity(); }, 25_000);

    let cleanedUp = false;
    const cleanup = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      clearInterval(interval);
      clearTimeout(inactivityTimer);
    };
    req.once('close', cleanup);
    /** `finish` emits when this response finishes; paired with `close` guards abrupt disconnect paths (API-007). */
    res.on('finish', cleanup);
    res.once('close', cleanup);
  };
}
