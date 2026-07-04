/**
 * Biometric admin panel API routes.
 * Mounted at /api/biometric — requires JWT auth + HR/Admin role.
 */
import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { liveAttendanceStream } from '../controllers/iclockController';
import {
  listDevices,
  getDevice,
  registerDevice,
  updateDevice,
  deleteDevice,
  getOnlineDevices,
  getDeviceLogs,
  getRecentLogs,
  sendCommand,
  listCommands,
  getBiometricAttendance,
  getEnrolledUsers,
  getUnlinkedEmployees,
  linkEmployee,
  unlinkEmployee,
  getDeviceSettings,
  reprocessOperlog,
} from '../controllers/biometricController';

const router = Router();

// All routes require auth
router.use(authenticateToken, requirePermission('attendance:view_all'));

// ─── Devices ─────────────────────────────────────────────────────────────────

router.get('/devices', listDevices);

router.post(
  '/devices',
  [
    body('name').trim().notEmpty().withMessage('Device name is required'),
    body('serialNumber').trim().notEmpty().withMessage('Serial number is required'),
    body('commKey').optional({ checkFalsy: true }).trim().isString(),
    body('model').optional().isString(),
    body('location').optional().isString(),
    body('timezone').optional().isInt({ min: -12, max: 14 }),
    validateRequest,
  ],
  registerDevice,
);

router.get('/devices/online', getOnlineDevices);

router.get(
  '/devices/:id',
  [param('id').notEmpty(), validateRequest],
  getDevice,
);

router.put(
  '/devices/:id',
  [
    param('id').notEmpty(),
    body('name').optional().trim().notEmpty(),
    body('commKey').optional().trim().notEmpty(),
    body('timezone').optional().isInt({ min: -12, max: 14 }),
    validateRequest,
  ],
  updateDevice,
);

router.delete(
  '/devices/:id',
  [param('id').notEmpty(), validateRequest],
  deleteDevice,
);

// ─── Device Settings (ZKTeco configuration guide) ────────────────────────────

router.get(
  '/devices/:id/settings',
  [param('id').notEmpty(), validateRequest],
  getDeviceSettings,
);

// ─── Re-process stored OPERLOG entries to recover enrolled user names ─────────

router.post(
  '/devices/:id/reprocess-operlog',
  [param('id').notEmpty(), validateRequest],
  reprocessOperlog,
);

// ─── Enrolled users (device-side enrollment list) ─────────────────────────────

router.get(
  '/devices/:id/enrolled-users',
  [param('id').notEmpty(), validateRequest],
  getEnrolledUsers,
);

// ─── Device Console / Logs ───────────────────────────────────────────────────

router.get(
  '/devices/:id/logs',
  [
    param('id').notEmpty(),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 200 }),
    validateRequest,
  ],
  getDeviceLogs,
);

router.get(
  '/logs',
  [
    query('limit').optional().isInt({ min: 1, max: 200 }),
    query('deviceId').optional().isString(),
    validateRequest,
  ],
  getRecentLogs,
);

// ─── Commands ────────────────────────────────────────────────────────────────

const VALID_COMMANDS = [
  'CMD_RESTART',
  'CMD_SYNCTIME',
  'CMD_CLEAR_ATTLOG',
  'CMD_CLEAR_OPERLOG',
  'DATA QUERY ATTLOG',
  'DATA UPDATE USERINFO',
  'DATA DELETE USERINFO',
];

router.post(
  '/devices/:id/command',
  [
    param('id').notEmpty(),
    body('command').isIn(VALID_COMMANDS).withMessage(`command must be one of: ${VALID_COMMANDS.join(', ')}`),
    body('params').optional().isObject(),
    validateRequest,
  ],
  sendCommand,
);

router.get(
  '/devices/:id/commands',
  [param('id').notEmpty(), validateRequest],
  listCommands,
);

// ─── Attendance Logs ─────────────────────────────────────────────────────────

router.get(
  '/attendance',
  [
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('from').optional().isISO8601(),
    query('to').optional().isISO8601(),
    validateRequest,
  ],
  getBiometricAttendance,
);

// ─── Employee Linking ────────────────────────────────────────────────────────

router.get('/employees/unlinked', getUnlinkedEmployees);

router.put(
  '/employees/:userId/link',
  [
    param('userId').notEmpty(),
    body('biometricId').trim().notEmpty().withMessage('biometricId (device PIN) is required'),
    validateRequest,
  ],
  linkEmployee,
);

router.delete(
  '/employees/:userId/link',
  [param('userId').notEmpty(), validateRequest],
  unlinkEmployee,
);

// ─── Live SSE ────────────────────────────────────────────────────────────────

router.get('/live', liveAttendanceStream);

export default router;
