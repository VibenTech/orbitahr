import { Router } from 'express';
import type { Request, Response } from 'express';
import { requireInternalJobSecret } from '../middleware/internalJobAuth';
import { getDb } from '../utils/getDb';
import { logApiError } from '../lib/logger';
import { successResponse, errorResponse } from '../utils/response';
import { documentExpiryNotifier } from '../jobs/documentExpiryNotifier';

const router = Router();
router.use(requireInternalJobSecret);

/**
 * POST /document-expiry-scan
 * Machine-to-machine trigger, not user-authenticated — meant to be called once
 * per tenant by an external daily scheduler passing X-Tenant-Slug (to resolve
 * req.db, same as any request) plus X-Internal-Job-Secret.
 */
router.post('/document-expiry-scan', async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const result = await documentExpiryNotifier.run(db);
    res.json(successResponse(result, 'Document expiry scan completed'));
  } catch (err) {
    logApiError(req, 'internalJobs.documentExpiryScan', err);
    res.status(500).json(errorResponse('Internal server error', undefined, req));
  }
});

export default router;
