import type { Request, Response } from 'express';
import type { PrismaClient } from '@prisma/tenant-client';
import { NotificationService } from '../services/notificationService';
import { sendResponse } from '../utils/response';
import { publicHttpErrorMessage, publicServerErrorMessage } from '../utils/publicError';

const notificationService = new NotificationService();

function getDb(req: Request): PrismaClient {
  return req.db as PrismaClient;
}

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
      const result = await notificationService.listForUser(userId, getDb(req), page, limit);
      sendResponse(res, 200, 'Notifications retrieved successfully', result);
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
}
