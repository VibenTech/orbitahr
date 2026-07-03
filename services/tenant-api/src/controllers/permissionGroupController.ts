import type { Request, Response } from 'express';
import { validationResult } from 'express-validator';
import { PermissionGroupService } from '../services/permissionGroupService';
import { getDb } from '../utils/getDb';
import { errorResponse, successResponse } from '../utils/response';

const permissionGroupService = new PermissionGroupService();

export class PermissionGroupController {
  getPermissionGroups = async (req: Request, res: Response): Promise<void> => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ success: false, message: 'Validation error', errors: errors.array() });
      return;
    }

    try {
      const { page = '1', limit = '10', search } = req.query;
      const result = await permissionGroupService.getPermissionGroups(
        getDb(req),
        parseInt(page as string, 10),
        parseInt(limit as string, 10),
        search as string
      );
      res.json(successResponse(result.data, result.message, result.pagination));
    } catch (error) {
      res.status(500).json(errorResponse('Failed to retrieve permission groups'));
    }
  };

  getPermissionGroupById = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await permissionGroupService.getPermissionGroupById(
        req.params['id'] as string,
        getDb(req)
      );
      res.status(result.success ? 200 : 404).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message)
      );
    } catch (error) {
      res.status(500).json(errorResponse('Failed to retrieve permission group'));
    }
  };

  createPermissionGroup = async (req: Request, res: Response): Promise<void> => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ success: false, message: 'Validation error', errors: errors.array() });
      return;
    }

    try {
      const { name, description, permissionIds } = req.body;
      const actor = {
        userId: req.user!.userId,
        role: req.user!.role,
        isSuperAdmin: req.user!.isSuperAdmin ?? false,
        permissions: req.user!.permissions ?? [],
      };

      const result = await permissionGroupService.createPermissionGroup(
        { name, description, permissionIds },
        actor,
        getDb(req)
      );

      res.status(result.success ? 201 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message)
      );
    } catch (error) {
      res.status(500).json(errorResponse('Failed to create permission group'));
    }
  };

  updatePermissionGroup = async (req: Request, res: Response): Promise<void> => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ success: false, message: 'Validation error', errors: errors.array() });
      return;
    }

    try {
      const { name, description, permissionIds } = req.body;
      const actor = {
        userId: req.user!.userId,
        role: req.user!.role,
        isSuperAdmin: req.user!.isSuperAdmin ?? false,
        permissions: req.user!.permissions ?? [],
      };

      const result = await permissionGroupService.updatePermissionGroup(
        req.params['id'] as string,
        { name, description, permissionIds },
        actor,
        getDb(req)
      );

      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message)
      );
    } catch (error) {
      res.status(500).json(errorResponse('Failed to update permission group'));
    }
  };

  deletePermissionGroup = async (req: Request, res: Response): Promise<void> => {
    try {
      const actor = {
        userId: req.user!.userId,
        role: req.user!.role,
        isSuperAdmin: req.user!.isSuperAdmin ?? false,
      };

      const result = await permissionGroupService.deletePermissionGroup(
        req.params['id'] as string,
        actor,
        getDb(req)
      );

      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(null, result.message) : errorResponse(result.message)
      );
    } catch (error) {
      res.status(500).json(errorResponse('Failed to delete permission group'));
    }
  };
}
