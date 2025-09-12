import type { Request, Response } from 'express';
import { PositionService } from '../services/positionService';
import type { AuthRequest } from '../types';
import { ResponseHelper } from '../utils/response';

interface ExtendedAuthRequest extends AuthRequest {
  query: any;
  params: any;
  body: any;
}

export class PositionController {
  private positionService: PositionService;

  constructor() {
    this.positionService = new PositionService();
  }

  public getPositions = async (req: ExtendedAuthRequest, res: Response) => {
    try {
      const { page = 1, limit = 10, search, isActive, departmentId } = req.query;
      const companyId = req.user?.companyId;

      if (!companyId) {
        return ResponseHelper.unauthorized(res, 'Company ID not found in token');
      }

      const result = await this.positionService.getPositions(
        companyId,
        { page: parseInt(page as string), limit: parseInt(limit as string) },
        { search: search as string, isActive: isActive ? isActive === 'true' : undefined, departmentId: departmentId as string }
      );

      ResponseHelper.paginated(res, 'Positions retrieved successfully', result.data, result.pagination);
    } catch (error) {
      console.error('Error getting positions:', error);
      ResponseHelper.internalError(res, 'Failed to retrieve positions');
    }
  };

  public getPositionById = async (req: ExtendedAuthRequest, res: Response) => {
    try {
      const { id } = req.params;
      const companyId = req.user?.companyId;

      if (!companyId) {
        return ResponseHelper.unauthorized(res, 'Company ID not found in token');
      }

      const result = await this.positionService.getPositionById(id, companyId);

      if (result.success) {
        ResponseHelper.success(res, result.message, result.data);
      } else {
        ResponseHelper.badRequest(res, result.message);
      }
    } catch (error) {
      console.error('Error getting position:', error);
      ResponseHelper.internalError(res, 'Failed to retrieve position');
    }
  };

  public createPosition = async (req: ExtendedAuthRequest, res: Response) => {
    try {
      const { title, description, departmentId } = req.body;
      const companyId = req.user?.companyId;
      const userId = req.user?.id;

      if (!companyId || !userId) {
        return ResponseHelper.unauthorized(res, 'Company ID or User ID not found in token');
      }

      const result = await this.positionService.createPosition(
        { title, description, departmentId },
        companyId
      );

      if (result.success) {
        ResponseHelper.created(res, result.message, result.data);
      } else {
        ResponseHelper.badRequest(res, result.message);
      }
    } catch (error) {
      console.error('Error creating position:', error);
      ResponseHelper.internalError(res, 'Failed to create position');
    }
  };

  public updatePosition = async (req: ExtendedAuthRequest, res: Response) => {
    try {
      const { id } = req.params;
      const { title, description, departmentId, isActive } = req.body;
      const companyId = req.user?.companyId;

      if (!companyId) {
        return ResponseHelper.unauthorized(res, 'Company ID not found in token');
      }

      const result = await this.positionService.updatePosition(
        id,
        { title, description, departmentId, isActive },
        companyId
      );

      if (result.success) {
        ResponseHelper.success(res, result.message, result.data);
      } else {
        ResponseHelper.badRequest(res, result.message);
      }
    } catch (error) {
      console.error('Error updating position:', error);
      ResponseHelper.internalError(res, 'Failed to update position');
    }
  };

  public deletePosition = async (req: ExtendedAuthRequest, res: Response) => {
    try {
      const { id } = req.params;
      const companyId = req.user?.companyId;

      if (!companyId) {
        return ResponseHelper.unauthorized(res, 'Company ID not found in token');
      }

      const result = await this.positionService.deletePosition(id, companyId);

      if (result.success) {
        ResponseHelper.success(res, result.message);
      } else {
        ResponseHelper.badRequest(res, result.message);
      }
    } catch (error) {
      console.error('Error deleting position:', error);
      ResponseHelper.internalError(res, 'Failed to delete position');
    }
  };
}
