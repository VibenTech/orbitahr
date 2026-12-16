import type { Request, Response } from 'express';
import { workspaceService, type DeleteWorkspaceOptions, type EmployeeConflict } from '../services/workspaceService';
import { auditService, type AuditContext } from '../services/auditService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { sendControllerError } from '../utils/httpError';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

/* Field-level read policy for the workspace module — maps the Role Builder's
   catalog field ids (rbac.ts) to the wire keys workspaceService returns. */
const WORKSPACE_READ_MAP: Record<string, readonly string[]> = {
  name: ['name'],
  description: ['description'],
  timezone: ['timezone'],
};
// Structural keys the UI needs regardless of field restrictions.
const WORKSPACE_READ_ALWAYS_KEEP = ['id', 'slug', 'isDefault', 'counts', 'createdAt'] as const;

export class WorkspaceController {
  // GET /api/workspaces — workspace:view
  list = async (req: Request, res: Response): Promise<void> => {
    try {
      const rows = await workspaceService.list(getDb(req));
      const rule = expandFieldRule(getFieldRule(req, 'workspace', 'view'), WORKSPACE_READ_MAP);
      res.json({ success: true, message: 'Workspaces retrieved', data: filterFields(rows, rule, WORKSPACE_READ_ALWAYS_KEEP) });
    } catch (error) {
      sendControllerError(req, res, error, 'Failed to list workspaces');
    }
  };

  // GET /api/workspaces/current — any authenticated member; feeds the
  // Settings → General tab with the active workspace's details.
  current = async (req: Request, res: Response): Promise<void> => {
    try {
      const row = await workspaceService.getById(req.user!.workspaceId!, getDb(req));
      const rule = expandFieldRule(getFieldRule(req, 'workspace', 'view'), WORKSPACE_READ_MAP);
      res.json({ success: true, message: 'Workspace retrieved', data: filterFields(row, rule, WORKSPACE_READ_ALWAYS_KEEP) });
    } catch (error) {
      sendControllerError(req, res, error, 'Failed to load current workspace');
    }
  };

  // POST /api/workspaces — workspace:create
  create = async (req: Request, res: Response): Promise<void> => {
    try {
      const body = req.body ?? {};
      const row = await workspaceService.create(
        { name: body.name, description: body.description, timezone: body.timezone },
        req.user!.userId,
        req.tenant!.maxWorkspaces,
        getDb(req),
      );
      auditService
        .log(getDb(req), auditService.fromReq(req), 'Create', 'Workspace', row.id, `Created workspace ${row.name}`)
        .catch(() => null);
      res.status(201).json({ success: true, message: 'Workspace created', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create workspace';
      res.status((error as { statusCode?: number }).statusCode ?? 400).json(errorResponse(message));
    }
  };

  // PATCH /api/workspaces/:id — workspace:edit (slug is immutable)
  update = async (req: Request, res: Response): Promise<void> => {
    try {
      const body = req.body ?? {};
      const row = await workspaceService.update(
        req.params.id as string,
        { name: body.name, description: body.description, timezone: body.timezone },
        getDb(req),
      );
      auditService
        .log(getDb(req), auditService.fromReq(req), 'Update', 'Workspace', row.id, `Updated workspace ${row.name}`)
        .catch(() => null);
      res.json({ success: true, message: 'Workspace updated', data: row });
    } catch (error) {
      sendControllerError(req, res, error, 'Failed to update workspace');
    }
  };

  // POST /api/workspaces/:id/set-default — workspace:edit
  setDefault = async (req: Request, res: Response): Promise<void> => {
    try {
      const row = await workspaceService.setDefault(req.params.id as string, getDb(req));
      auditService
        .log(getDb(req), auditService.fromReq(req), 'Update', 'Workspace', row.id, `Set default workspace to ${row.name}`)
        .catch(() => null);
      res.json({ success: true, message: 'Default workspace updated', data: row });
    } catch (error) {
      sendControllerError(req, res, error, 'Failed to set default workspace');
    }
  };

  // GET /api/workspaces/:id/delete-impact?targetId= — workspace:delete
  deleteImpact = async (req: Request, res: Response): Promise<void> => {
    try {
      const targetId = typeof req.query.targetId === 'string' && req.query.targetId ? req.query.targetId : undefined;
      const impact = await workspaceService.getDeleteImpact(req.params.id as string, targetId, getDb(req));
      res.json({ success: true, message: 'Delete impact computed', data: impact });
    } catch (error) {
      sendControllerError(req, res, error, 'Failed to compute delete impact');
    }
  };

  // DELETE /api/workspaces/:id — workspace:delete
  remove = async (req: Request, res: Response): Promise<void> => {
    try {
      const body = req.body ?? {};
      const opts: DeleteWorkspaceOptions =
        body.mode === 'migrate'
          ? { mode: 'migrate', targetWorkspaceId: body.targetWorkspaceId }
          : { mode: 'purge' };

      const result = await workspaceService.remove(req.params.id as string, opts, getDb(req));

      // The audit row is written after the workspace is gone. fromReq()'s
      // workspaceId may point at the deleted workspace — its AuditLog FK
      // insert would fail silently — so anchor the entry to a surviving
      // workspace (migrate target) or leave it tenant-wide (null).
      const ctx: AuditContext = {
        ...auditService.fromReq(req),
        workspaceId:
          result.mode === 'migrate'
            ? result.targetWorkspaceId
            : req.user!.workspaceId! === result.deletedWorkspaceId
              ? undefined
              : req.user!.workspaceId!,
      };
      auditService
        .log(
          getDb(req),
          ctx,
          'Delete',
          'Workspace',
          result.deletedWorkspaceId,
          `Deleted workspace ${result.deletedWorkspaceName} (mode=${result.mode})`,
          'WARNING',
        )
        .catch(() => null);

      res.json({ success: true, message: 'Workspace deleted', data: result });
    } catch (error) {
      const conflicts = (error as { conflicts?: EmployeeConflict[] })?.conflicts;
      if (conflicts) {
        res.status(409).json({
          success: false,
          message: error instanceof Error ? error.message : 'Employee conflicts prevent migration',
          data: { conflicts },
        });
        return;
      }
      sendControllerError(req, res, error, 'Failed to delete workspace');
    }
  };
}
