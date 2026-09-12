/**
 * iClock Push SDK (ADMS) protocol routes.
 *
 * Mounted at /api/biometric/iclock — intentionally NOT behind authenticateToken.
 * Device authentication is handled by the deviceAuth middleware (SN + CommKey).
 *
 * Tenant resolution (resolveTenantMiddleware + getTenantDbMiddleware) runs first
 * because these routes are under /api/* — so req.db and req.tenant are always set.
 */
import { Router, type RequestHandler } from 'express';
import express from 'express';
import { deviceAuth } from '../middleware/deviceAuth';
import { deviceAuthLimiter, deviceAuthIpLimiter, deviceLimiter as deviceLimiterRaw } from '../middleware/rateLimiting';

const deviceLimiter = deviceLimiterRaw as unknown as RequestHandler;
import {
  iclockInit,
  iclockPush,
  iclockGetRequest,
  iclockDeviceCmd,
} from '../controllers/iclockController';

const router = Router();

// Per-device flood protection (permissive — devices heartbeat ~every 60s) — runs
// before deviceAuth so unauthenticated CommKey-guessing floods are bounded too.
router.use(deviceLimiter);
router.use(deviceAuthIpLimiter as unknown as RequestHandler);
router.use(deviceAuthLimiter as unknown as RequestHandler);

// All routes require device authentication
router.use(deviceAuth);

// Only buffer attendance payloads after the device has authenticated.
router.use(express.text({ type: '*/*', limit: '2mb' }));

// GET  /api/biometric/iclock/cdata    — device init / heartbeat
// POST /api/biometric/iclock/cdata    — attendance push
router.get('/cdata', iclockInit);
router.post('/cdata', iclockPush);

// GET  /api/biometric/iclock/getrequest  — poll for pending commands
router.get('/getrequest', iclockGetRequest);

// POST /api/biometric/iclock/devicecmd   — command acknowledgment
router.post('/devicecmd', iclockDeviceCmd);

export default router;
