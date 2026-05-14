import bcrypt from 'bcryptjs';
import type { NextFunction, Request, Response } from 'express';
import { getDb } from '../utils/getDb';
import { JobBoardSettingsService } from '../services/jobBoardSettingsService';
import { errorResponse } from '../utils/response';

const settingsService = new JobBoardSettingsService();

export function extractJobBoardApplySecret(req: Request): string | undefined {
  const rawAuth = req.headers.authorization;
  if (typeof rawAuth === 'string') {
    const m = /^Bearer\s+(\S+)/i.exec(rawAuth.trim());
    if (m?.[1]) return m[1];
  }
  const h = req.headers['x-job-board-apply-secret'];
  if (typeof h === 'string') return h.trim();
  if (Array.isArray(h)) return h[0]?.trim();
  return undefined;
}

/**
 * Verifies bcrypt-stored tenant apply secret before accepting public applications.
 */
export async function requireJobBoardApplySecret(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const plain = extractJobBoardApplySecret(req);
    const db = getDb(req);
    const settings = await settingsService.getOrCreate(db);

    if (!plain || !settings.applicationSecretHash) {
      res
        .status(401)
        .json(errorResponse(
          settings.applicationSecretHash
            ? 'Missing integration secret — send Authorization: Bearer <secret> or X-Job-Board-Apply-Secret.'
            : 'Applications are disabled until HR generates an apply secret under Jobs → Website integration.',
        ));
      return;
    }

    const matches = await bcrypt.compare(plain, settings.applicationSecretHash);
    if (!matches) {
      res.status(401).json(errorResponse('Invalid integration secret.'));
      return;
    }

    next();
  } catch {
    res.status(500).json(errorResponse('Could not validate integration secret'));
  }
}
