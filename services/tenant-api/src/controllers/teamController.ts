import type { Request, Response } from 'express';
import { teamService } from '../services/teamService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

export class TeamController {
  // GET /api/team/members
  async listMembers(req: Request, res: Response): Promise<void> {
    try {
      const rows = await teamService.listMembers(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'team.listMembers', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load team members')));
    }
  }
}

export const teamController = new TeamController();
