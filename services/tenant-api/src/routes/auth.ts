import { Router, type RequestHandler } from 'express';
import { body, param } from 'express-validator';
import { checkUserLimit } from '@orbitahr/shared-middleware';
import { AuthController } from '../controllers/authController';
import { GuestInviteController } from '../controllers/guestInviteController';
import { authenticateToken, requireHR } from '../middleware/auth';
import { authLimiter, sensitiveLimiter } from '../middleware/rateLimiting';
import {
  handleValidationErrors,
  PASSWORD_POLICY_MAX,
  PASSWORD_POLICY_MIN,
  validateChangePassword,
  validateCreateUser,
  validateLogin,
} from '../middleware/validation';

/**
 * @swagger
 * tags:
 *   name: Authentication
 *   description: User authentication and authorization endpoints
 */

const router = Router();
const authController = new AuthController();
const guestInviteController = new GuestInviteController();
const enforceSeatLimit = checkUserLimit as unknown as RequestHandler;

// ── Public routes ──────────────────────────────────────────────────────────────

router.post('/login', authLimiter as unknown as RequestHandler, validateLogin, authController.login);

router.post(
  '/refresh',
  authLimiter as unknown as RequestHandler,
  // token can come from httpOnly cookie OR body (for non-browser clients)
  authController.refresh,
);

router.post(
  '/forgot-password',
  authLimiter as unknown as RequestHandler,
  [body('email').isEmail().normalizeEmail(), handleValidationErrors],
  authController.forgotPassword,
);

router.post(
  '/reset-password',
  authLimiter as unknown as RequestHandler,
  [
    body('token').notEmpty(),
    body('newPassword')
      .trim()
      .isLength({
        min: PASSWORD_POLICY_MIN,
        max: PASSWORD_POLICY_MAX,
      })
      .withMessage(
        `Password must be ${PASSWORD_POLICY_MIN}–${PASSWORD_POLICY_MAX} characters`,
      ),
    handleValidationErrors,
  ],
  authController.resetPassword,
);

router.post(
  '/accept-invite',
  authLimiter as unknown as RequestHandler,
  [
    body('token').notEmpty(),
    body('newPassword')
      .trim()
      .isLength({
        min: PASSWORD_POLICY_MIN,
        max: PASSWORD_POLICY_MAX,
      })
      .withMessage(
        `Password must be ${PASSWORD_POLICY_MIN}–${PASSWORD_POLICY_MAX} characters`,
      ),
    handleValidationErrors,
  ],
  authController.acceptInvite,
);

router.post(
  '/accept-guest-invite',
  authLimiter as unknown as RequestHandler,
  [
    body('token').notEmpty(),
    body('newPassword')
      .trim()
      .isLength({
        min: PASSWORD_POLICY_MIN,
        max: PASSWORD_POLICY_MAX,
      })
      .withMessage(
        `Password must be ${PASSWORD_POLICY_MIN}–${PASSWORD_POLICY_MAX} characters`,
      ),
    body('firstName').trim().notEmpty().withMessage('First name is required'),
    body('lastName').trim().notEmpty().withMessage('Last name is required'),
    handleValidationErrors,
  ],
  guestInviteController.acceptGuestInvite,
);

router.post('/verify-token', authenticateToken, authController.verifyToken);

// ── Protected routes ──────────────────────────────────────────────────────────

router.get('/profile', authenticateToken, authController.getProfile);
router.put('/profile', authenticateToken, authController.updateProfile);
router.post('/change-password', authenticateToken, authLimiter as unknown as RequestHandler, validateChangePassword, authController.changePassword);
router.post('/logout', authenticateToken, authController.logout);
router.get('/my-data', authenticateToken, authController.getMyData);
router.delete('/my-data', authenticateToken, authController.eraseMyData);

// ── Admin/HR only ─────────────────────────────────────────────────────────────

router.post(
  '/create-user',
  sensitiveLimiter as unknown as RequestHandler,
  authenticateToken,
  requireHR,
  enforceSeatLimit,
  validateCreateUser,
  authController.createUser,
);

router.post(
  '/invite',
  sensitiveLimiter as unknown as RequestHandler,
  authenticateToken,
  requireHR,
  enforceSeatLimit,
  [
    body('email').isEmail().normalizeEmail(),
    body('firstName').trim().notEmpty(),
    body('lastName').trim().notEmpty(),
    body('role').isIn(['ADMIN', 'MANAGER', 'HR', 'EMPLOYEE']),
    handleValidationErrors,
  ],
  authController.inviteEmployee,
);

router.post(
  '/admin-reset-password/:userId',
  sensitiveLimiter as unknown as RequestHandler,
  authenticateToken,
  requireHR,
  [
    param('userId').isUUID().withMessage('Valid user ID is required'),
    body('newPassword')
      .optional()
      .trim()
      .isLength({
        min: PASSWORD_POLICY_MIN,
        max: PASSWORD_POLICY_MAX,
      })
      .withMessage(
        `Password must be ${PASSWORD_POLICY_MIN}–${PASSWORD_POLICY_MAX} characters`,
      ),
    handleValidationErrors,
  ],
  authController.adminResetPassword,
);

export default router;
