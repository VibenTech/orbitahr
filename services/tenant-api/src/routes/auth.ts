import { Router, type RequestHandler } from 'express';
import { AuthController } from '../controllers/authController';
import { authenticateToken } from '../middleware/auth';
import { authLimiter } from '../middleware/rateLimiting';
import { validateChangePassword, validateLogin } from '../middleware/validation';

const router = Router();
const authController = new AuthController();

// ── Public routes ──────────────────────────────────────────────────────────────

router.post('/login', authLimiter as unknown as RequestHandler, validateLogin, authController.login);

router.post(
  '/refresh',
  authLimiter as unknown as RequestHandler,
  // token can come from httpOnly cookie OR body (for non-browser clients)
  authController.refresh,
);

router.post('/verify-token', authenticateToken, authController.verifyToken);

// ── Protected routes ──────────────────────────────────────────────────────────

router.get('/profile', authenticateToken, authController.getProfile);
router.put('/profile', authenticateToken, authController.updateProfile);
router.post('/switch-workspace', authenticateToken, authController.switchWorkspace);
router.post('/change-password', authenticateToken, authLimiter as unknown as RequestHandler, validateChangePassword, authController.changePassword);
router.post('/logout', authenticateToken, authController.logout);

export default router;
