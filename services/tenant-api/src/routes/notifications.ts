/**
 * @swagger
 * tags:
 *   name: Notifications
 *   description: In-app notification management
 */

import { Router } from 'express';
import { NotificationController } from '../controllers/notificationController';
import { authenticateToken } from '../middleware/auth';

const router = Router();
const notificationController = new NotificationController();

/**
 * @swagger
 * /api/notifications:
 *   get:
 *     summary: List notifications for the authenticated user
 *     tags: [Notifications]
 *     security:
 *       - bearerAuth: []
 */
router.get('/', authenticateToken, notificationController.list);

/**
 * @swagger
 * /api/notifications/read-all:
 *   put:
 *     summary: Mark all notifications as read
 */
router.put('/read-all', authenticateToken, notificationController.markAllRead);

/** Static paths must precede `/:id` routes to avoid accidental param capture. */
router.get('/unread-count', authenticateToken, notificationController.unreadCount);
router.get('/vapid-key', authenticateToken, notificationController.vapidKey);

router.post('/subscribe', authenticateToken, notificationController.subscribe);

router.delete('/subscribe', authenticateToken, notificationController.unsubscribe);

router.get('/stream', authenticateToken, notificationController.stream);

/**
 * @swagger
 * /api/notifications/{id}/read:
 */
router.put('/:id/read', authenticateToken, notificationController.markRead);

/**
 * @swagger
 * /api/notifications/{id}:
 */
router.delete('/:id', authenticateToken, notificationController.remove);

export default router;
