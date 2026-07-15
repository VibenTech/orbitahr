import { Router, type RequestHandler } from 'express';
import { body } from 'express-validator';
import { AuthController } from '../controllers/authController';
import { authenticateToken } from '../middleware/auth';
import { authLimiter } from '../middleware/rateLimiting';
import { validateChangePassword, validateLogin, validateRequest } from '../middleware/validation';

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

router.post(
  '/forgot-password',
  authLimiter as unknown as RequestHandler,
  body('email').isEmail().withMessage('A valid email is required'),
  validateRequest,
  authController.forgotPassword,
);

router.post(
  '/reset-password',
  authLimiter as unknown as RequestHandler,
  body('token').notEmpty().withMessage('Reset token is required'),
  body('newPassword').isString().isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  validateRequest,
  authController.resetPassword,
);

// ── Protected routes ──────────────────────────────────────────────────────────

router.get('/profile', authenticateToken, authController.getProfile);
router.put('/profile', authenticateToken, authController.updateProfile);
router.post('/switch-workspace', authenticateToken, authController.switchWorkspace);
router.post('/change-password', authenticateToken, authLimiter as unknown as RequestHandler, validateChangePassword, authController.changePassword);
router.post('/logout', authenticateToken, authController.logout);

export default router;
