import type { Request, Response } from 'express';
import { JobBoardSettingsService } from '../services/jobBoardSettingsService';
import { getDb } from '../utils/getDb';
import { successResponse } from '../utils/response';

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
        },
        'Job board integration status',
      ),
    );
  };

  /** Generates a new apply secret — old secret stops working immediately. */
  rotateApplySecret = async (_req: Request, res: Response): Promise<void> => {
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
