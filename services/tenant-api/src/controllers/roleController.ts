import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { roleService, type RoleActor } from '../services/roleService';
import { validatePermissionInput, type PermissionInput } from '../services/rbacShared';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

/**
 * The acting user, including their own effective grants — roleService uses these
 * as the ceiling on what a role may be given (no granting what you don't hold).
 */
function actorFromReq(req: Request): RoleActor {
  return {
    userId: req.user!.userId,
    workspaceId: req.user!.workspaceId!,
    isSuperAdmin: !!req.user!.isSuperAdmin,
    permissions: req.userPermissions ?? [],
  };
}

function firstString(v: unknown): string | undefined {
  if (typeof v === 'string' && v.trim()) return v;
  if (Array.isArray(v) && typeof v[0] === 'string') return v[0];
  return undefined;
}

function parsePermissions(body: unknown): PermissionInput[] | undefined {
  if (body === undefined) return undefined;
  if (!Array.isArray(body)) throw new Error('permissions must be an array');
  const perms = body as PermissionInput[];
  perms.forEach(validatePermissionInput);
  return perms;
}

export class RoleController {
  // GET /api/roles
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await roleService.list(getDb(req));
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'roles.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load roles')));
    }
  }

  // GET /api/roles/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await roleService.getById(req.params.id as string, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Role not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'roles.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load role')));
    }
  }

  // GET /api/roles/preview?roleId=&positionId=
  async preview(req: Request, res: Response): Promise<void> {
    try {
      const roleId = firstString(req.query.roleId);
      const positionId = firstString(req.query.positionId);
      const permissions = await roleService.previewEffective(roleId, positionId, getDb(req));
      res.json({ success: true, data: { permissions } });
    } catch (error) {
      logApiError(req, 'roles.preview', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to compute preview')));
    }
  }

  // POST /api/roles
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const permissions = parsePermissions(body.permissions) ?? [];
      const row = await roleService.create(
        {
          name: body.name,
          description: body.description,
          color: body.color,
          permissions,
          parentRoleId: body.parentRoleId !== undefined ? body.parentRoleId : undefined,
        },
        actorFromReq(req),
        getDb(req),
      );
      res.status(201).json({ success: true, message: 'Role created', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create role';
      const status = (error as { statusCode?: number })?.statusCode ?? 400;
      res.status(status).json(errorResponse(message));
    }
  }

  // PATCH/PUT /api/roles/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const permissions = parsePermissions(body.permissions);
      const row = await roleService.update(
        req.params.id as string,
        {
          name: body.name,
          description: body.description,
          color: body.color,
          permissions,
          parentRoleId: body.parentRoleId !== undefined ? body.parentRoleId : undefined,
        },
        actorFromReq(req),
        getDb(req),
      );
      res.json({ success: true, message: 'Role updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update role';
      const carried = (error as { statusCode?: number })?.statusCode;
      res.status(carried ?? (message === 'Role not found' ? 404 : 400)).json(errorResponse(message));
    }
  }

  // DELETE /api/roles/:id
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await roleService.remove(id, getDb(req));
      res.json({ success: true, message: 'Role deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete role';
      res.status(message === 'Role not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/roles/:id/duplicate
  async duplicate(req: Request, res: Response): Promise<void> {
    try {
      const row = await roleService.duplicate(req.params.id as string, getDb(req));
      res.status(201).json({ success: true, message: 'Role duplicated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to duplicate role';
      res.status(message === 'Role not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/roles/:id/assign — body: { userId }
  async assign(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.body?.userId;
      if (typeof userId !== 'string' || !userId.trim()) {
        res.status(400).json(errorResponse('userId is required'));
        return;
      }
      // Non-superadmins are strictly restricted to their own active workspaceId
      let workspaceId = req.user!.workspaceId!;
      if (req.user?.isSuperAdmin && req.body?.workspaceId !== undefined) {
        workspaceId = req.body.workspaceId;
      }
      await roleService.assign(
        { userId, roleId: req.params.id as string, workspaceId },
        actorFromReq(req),
        getDb(req),
      );
      res.json({ success: true, message: 'Role assigned' });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to assign role');
    }
  }

  // POST /api/roles/unassign — body: { userId, roleId }
  async unassign(req: Request, res: Response): Promise<void> {
    try {
      const { userId, roleId } = req.body ?? {};
      if (typeof userId !== 'string' || !userId.trim() || typeof roleId !== 'string' || !roleId.trim()) {
        res.status(400).json(errorResponse('userId and roleId are required'));
        return;
      }
      await roleService.unassign({ userId, roleId }, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Role unassigned' });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to unassign role');
    }
  }
}

export const roleController = new RoleController();
