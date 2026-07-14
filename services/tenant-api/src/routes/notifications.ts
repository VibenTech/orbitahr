

import { Router } from 'express';
import { NotificationController } from '../controllers/notificationController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const notificationController = new NotificationController();

// All routes below are inherently self-service — every handler scopes its
// query to req.user.userId in the service layer, so there's no cross-user
// exposure. `notifications:view` is added to reads for defense-in-depth
// (lets a future role explicitly DENY the module); mutation routes stay
// authenticateToken-only because every default role only grants `view` on
// this module, and gating "mark my own notification read" behind an edit
// grant would break normal self-service for Employee/Manager roles.
router.get('/', authenticateToken, requirePermission('notifications:view'), notificationController.list);


router.put('/read-all', authenticateToken, notificationController.markAllRead);

/** Static paths must precede `/:id` routes to avoid accidental param capture. */
router.get('/unread-count', authenticateToken, requirePermission('notifications:view'), notificationController.unreadCount);
router.get('/stats', authenticateToken, requirePermission('notifications:view'), notificationController.stats);
router.get('/vapid-key', authenticateToken, notificationController.vapidKey);

router.post('/subscribe', authenticateToken, notificationController.subscribe);

router.delete('/subscribe', authenticateToken, notificationController.unsubscribe);

router.get('/stream', authenticateToken, notificationController.stream);

router.put('/archive-read', authenticateToken, notificationController.archiveAllRead);


router.put('/:id/read', authenticateToken, notificationController.markRead);

router.put('/:id/archive', authenticateToken, notificationController.archive);


router.delete('/:id', authenticateToken, notificationController.remove);

export default router;
