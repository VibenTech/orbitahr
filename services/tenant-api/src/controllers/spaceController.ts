import type { Request, Response } from 'express';
import type { CreateSpaceData, SpaceFilters, UpdateSpaceData } from '../services/spaceService';
import { SpaceService } from '../services/spaceService';
import { getDb } from '../utils/getDb';
import { errorResponse, successResponse } from '../utils/response';

const spaceService = new SpaceService();

export class SpaceController {
  createSpace = async (req: Request, res: Response): Promise<void> => {
    try {
      const { name, description, color, icon } = req.body;
      if (!name) {
        res.status(400).json(errorResponse('Name is required'));
        return;
      }
      const spaceData: CreateSpaceData = { name, description, color, icon };
      const result = await spaceService.createSpace(spaceData, getDb(req));
      res.status(result.success ? 201 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message, result.error),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  getSpaces = async (req: Request, res: Response): Promise<void> => {
    try {
      const page = parseInt(req.query['page'] as string) || 1;
      const limit = parseInt(req.query['limit'] as string) || 50;
      const filters: SpaceFilters = {
        search: req.query['search'] as string,
        isActive: req.query['isActive'] !== undefined ? req.query['isActive'] === 'true' : undefined,
      };
      const result = await spaceService.getSpaces(page, limit, filters, getDb(req));
      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(result.data, result.message, result.pagination) : errorResponse(result.message, result.error),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  getSpaceById = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await spaceService.getSpaceById(req.params['id'] as string, getDb(req));
      res.status(result.success ? 200 : 404).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  updateSpace = async (req: Request, res: Response): Promise<void> => {
    try {
      const updateData: UpdateSpaceData = {
        name: req.body.name,
        description: req.body.description,
        color: req.body.color,
        icon: req.body.icon,
        isActive: req.body.isActive,
      };
      const result = await spaceService.updateSpace(req.params['id'] as string, updateData, getDb(req));
      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message, result.error),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  deleteSpace = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await spaceService.deleteSpace(req.params['id'] as string, getDb(req));
      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(null, result.message) : errorResponse(result.message),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };
}
