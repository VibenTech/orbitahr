import type { Request, Response } from 'express';
import { workspaceService } from '../services/workspaceService';
import { auditService } from '../services/auditService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';

export class WorkspaceController {
  // POST /api/workspaces — gated by workspace:create (requirePermission on
  // the route); Super Admins bypass automatically.
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await workspaceService.create(
        { name: body.name, description: body.description, timezone: body.timezone },
        req.user!.userId,
        getDb(req),
      );
      auditService
        .log(getDb(req), auditService.fromReq(req), 'Create', 'Workspace', row.id, `Created workspace ${row.name}`)
        .catch(() => null);
      res.status(201).json({ success: true, message: 'Workspace created', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create workspace';
      res.status(400).json(errorResponse(message));
    }
  }
}
