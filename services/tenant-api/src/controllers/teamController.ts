import type { Request, Response } from 'express';
import { teamService } from '../services/teamService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

/* Field-level read policy for the team module — maps the Role Builder's catalog
   field ids (rbac.ts) to the wire keys teamService.listMembers returns. */
const TEAM_READ_MAP: Record<string, readonly string[]> = {
  member: ['email', 'avatarUrl', 'jobTitle'],
  role: ['roleName', 'roleColor'],
  department: ['position'],
  status: ['status'],
};
// Structural / relational keys the UI needs regardless of field restrictions.
const TEAM_READ_ALWAYS_KEEP = [
  'id', 'userId', 'employeeId', 'name', 'positionId', 'roleId', 'isOrgWide',
] as const;

export class TeamController {
  // GET /api/team/members
  async listMembers(req: Request, res: Response): Promise<void> {
    try {
      const rows = await teamService.listMembers(req.user!.workspaceId!, getDb(req));
      const rule = expandFieldRule(getFieldRule(req, 'team', 'view'), TEAM_READ_MAP);
      res.json({ success: true, data: filterFields(rows, rule, TEAM_READ_ALWAYS_KEEP) });
    } catch (error) {
      logApiError(req, 'team.listMembers', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load team members')));
    }
  }
}

export const teamController = new TeamController();
