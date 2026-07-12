

import { Router } from 'express';
import { NotificationController } from '../controllers/notificationController';
import { authenticateToken } from '../middleware/auth';

const router = Router();
const notificationController = new NotificationController();


router.get('/', authenticateToken, notificationController.list);


router.put('/read-all', authenticateToken, notificationController.markAllRead);

/** Static paths must precede `/:id` routes to avoid accidental param capture. */
router.get('/unread-count', authenticateToken, notificationController.unreadCount);
router.get('/stats', authenticateToken, notificationController.stats);
router.get('/vapid-key', authenticateToken, notificationController.vapidKey);

router.post('/subscribe', authenticateToken, notificationController.subscribe);

router.delete('/subscribe', authenticateToken, notificationController.unsubscribe);

router.get('/stream', authenticateToken, notificationController.stream);

router.put('/archive-read', authenticateToken, notificationController.archiveAllRead);


router.put('/:id/read', authenticateToken, notificationController.markRead);

router.put('/:id/archive', authenticateToken, notificationController.archive);


router.delete('/:id', authenticateToken, notificationController.remove);

export default router;
