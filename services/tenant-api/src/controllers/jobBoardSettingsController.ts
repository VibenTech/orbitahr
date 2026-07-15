import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import {
  JobBoardSettingsService,
  normalizeJobBoardCorsOrigins,
} from '../services/jobBoardSettingsService';
import { getDb } from '../utils/getDb';
import { errorResponse, successResponse } from '../utils/response';

const svc = new JobBoardSettingsService();

export class JobBoardSettingsController {
  getStatus = async (req: Request, res: Response): Promise<void> => {
    const row = await svc.getOrCreate(getDb(req));
    res.status(200).json(
      successResponse(
        {
          applySecretConfigured: Boolean(row.applicationSecretHash),
          applySecretPrefix: row.applySecretPrefix,
          applySecretIssuedAt: row.applicationSecretIssuedAt?.toISOString() ?? null,
          allowedCorsOrigins: row.allowedCorsOrigins ?? [],
        },
        'Job board integration status',
      ),
    );
  };

  /** Saves Career API browser CORS allowlist (HTTPS origins; HTTP only localhost). */
  updateCorsOrigins = async (req: Request, res: Response): Promise<void> => {
    try {
      const origins = normalizeJobBoardCorsOrigins(req.body.origins);
      const row = await svc.updateAllowedCorsOrigins(getDb(req), origins);
      res.status(200).json(
        successResponse(
          { allowedCorsOrigins: row.allowedCorsOrigins ?? [] },
          'Allowed origins saved. Cross-origin browsers may take up to a minute to reflect changes.',
        ),
      );
    } catch (error) {
      sendCrudError(req, res, error, 'Invalid origins');
    }
  };

  /** Generates a new apply secret — old secret stops working immediately. */
  rotateApplySecret = async (req: Request, res: Response): Promise<void> => {
    const { plain, preview } = await svc.rotateApplySecret(getDb(req));
    res.status(200).json(
      successResponse(
        {
          applySecret: plain,
          applySecretPrefix: preview.applySecretPrefix,
          applySecretIssuedAt: preview.applicationSecretIssuedAt?.toISOString() ?? null,
        },
        'Store this secret securely (server-side). It will not be shown again.',
      ),
    );
  };
}
