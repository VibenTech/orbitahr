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
 * Always runs bcrypt.compare to avoid timing side-channels when no secret is configured.
 */
export async function requireJobBoardApplySecret(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const plain = extractJobBoardApplySecret(req);
    const db = getDb(req);
    const settings = await settingsService.getOrCreate(db);

    const DUMMY_HASH = '$2b$10$invalidhashpaddingtomakethisconst.ant.length.aaaaaa';
    const hashToCompare = settings.applicationSecretHash ?? DUMMY_HASH;
    const matches = plain ? await bcrypt.compare(plain, hashToCompare) : false;

    if (!matches || !settings.applicationSecretHash) {
      res.status(401).json(errorResponse(
        !settings.applicationSecretHash
          ? 'Applications are disabled until HR generates an apply secret.'
          : 'Invalid or missing integration secret.',
      ));
      return;
    }

    next();
  } catch {
    res.status(500).json(errorResponse('Could not validate integration secret'));
  }
}
