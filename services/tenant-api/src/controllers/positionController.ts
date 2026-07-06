import type { Request, Response } from 'express';
import { PositionService } from '../services/positionService';
import { getDb } from '../utils/getDb';
import { errorResponse, successResponse } from '../utils/response';

const positionService = new PositionService();

export class PositionController {
  getPositions = async (req: Request, res: Response): Promise<void> => {
    try {
      const { page = '1', limit = '10', search, isActive, departmentId } = req.query;
      const result = await positionService.getPositions(
        parseInt(page as string),
        parseInt(limit as string),
        { search: search as string, isActive: isActive !== undefined ? isActive === 'true' : undefined, departmentId: departmentId as string },
        getDb(req),
      );
      res.json(successResponse(result.data, result.message, result.pagination));
    } catch (error) {
      res.status(500).json(errorResponse('Failed to retrieve positions'));
    }
  };

  getPositionById = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await positionService.getPositionById(req.params['id'] as string, getDb(req));
      res.status(result.success ? 200 : 404).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Failed to retrieve position'));
    }
  };

  createPosition = async (req: Request, res: Response): Promise<void> => {
    try {
      const { title, description, departmentId, roleId, permissionIds, permissionGroupIds } = req.body;
      const actor = {
        userId: req.user!.userId,
        isSuperAdmin: req.user!.isSuperAdmin ?? false,
        permissions: req.user!.permissions ?? [],
      };
      const result = await positionService.createPosition(
        { title, description, departmentId, roleId, permissionIds, permissionGroupIds },
        actor,
        getDb(req),
      );
      res.status(result.success ? 201 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Failed to create position'));
    }
  };

  updatePosition = async (req: Request, res: Response): Promise<void> => {
    try {
      const { title, description, departmentId, roleId, isActive, permissionIds, permissionGroupIds } = req.body;
      const actor = {
        userId: req.user!.userId,
        isSuperAdmin: req.user!.isSuperAdmin ?? false,
        permissions: req.user!.permissions ?? [],
      };
      const result = await positionService.updatePosition(
        req.params['id'] as string,
        { title, description, departmentId, roleId, isActive, permissionIds, permissionGroupIds },
        actor,
        getDb(req),
      );
      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message),
      );
    } catch (error) {
      console.error('[PositionController] Error in updatePosition:', error);
      res.status(500).json(errorResponse(error instanceof Error ? error.message : 'Failed to update position'));
    }
  };

  deletePosition = async (req: Request, res: Response): Promise<void> => {
    try {
      const actor = {
        userId: req.user!.userId,
        isSuperAdmin: req.user!.isSuperAdmin ?? false,
      };
      const result = await positionService.deletePosition(req.params['id'] as string, actor, getDb(req));
      res.status(result.success ? 200 : 404).json(
        result.success ? successResponse(null, result.message) : errorResponse(result.message),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Failed to delete position'));
    }
  };
}
