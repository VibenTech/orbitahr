import type { Request, Response } from 'express';
import { validationResult } from 'express-validator';
import { UserPermissionService } from '../services/userPermissionService';
import { getDb } from '../utils/getDb';
import { errorResponse, successResponse } from '../utils/response';

const userPermissionService = new UserPermissionService();

export class UserPermissionController {
  getUserOverrides = async (req: Request, res: Response): Promise<void> => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ success: false, message: 'Validation error', errors: errors.array() });
      return;
    }

    try {
      const userId = req.params['userId'] as string;
      const result = await userPermissionService.getUserOverrides(userId, getDb(req));
      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message)
      );
    } catch (error) {
      res.status(500).json(errorResponse('Failed to retrieve user permission overrides'));
    }
  };

  grantOverride = async (req: Request, res: Response): Promise<void> => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ success: false, message: 'Validation error', errors: errors.array() });
      return;
    }

    try {
      const { userId, permissionId, expiresAt } = req.body;
      const actor = {
        userId: req.user!.userId,
        role: req.user!.role,
        isSuperAdmin: req.user!.isSuperAdmin ?? false,
        permissions: req.user!.permissions ?? [],
      };

      const result = await userPermissionService.grantOverride(
        { userId, permissionId, expiresAt },
        actor,
        getDb(req)
      );

      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message)
      );
    } catch (error) {
      res.status(500).json(errorResponse('Failed to grant user permission override'));
    }
  };

  revokeOverride = async (req: Request, res: Response): Promise<void> => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ success: false, message: 'Validation error', errors: errors.array() });
      return;
    }

    try {
      const { userId, permissionId } = req.body;
      const actor = {
        userId: req.user!.userId,
        role: req.user!.role,
        isSuperAdmin: req.user!.isSuperAdmin ?? false,
      };

      const result = await userPermissionService.revokeOverride(
        userId,
        permissionId,
        actor,
        getDb(req)
      );

      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(null, result.message) : errorResponse(result.message)
      );
    } catch (error) {
      res.status(500).json(errorResponse('Failed to revoke user permission override'));
    }
  };
}
