import type { Request, Response } from 'express';
import { HolidayService } from '../services/holidayService';
import type { AuthRequest } from '../types';
import { ResponseHelper } from '../utils/response';

// Extend AuthRequest to include Express Request properties
interface ExtendedAuthRequest extends AuthRequest {
  query: any;
  params: any;
  body: any;
}

export class HolidayController {
  private holidayService: HolidayService;

  constructor() {
    this.holidayService = new HolidayService();
  }

  /**
   * Get all holidays with pagination and filtering
   */
  public getHolidays = async (req: ExtendedAuthRequest, res: Response) => {
    try {
      const { page = 1, limit = 10, search, year, isRecurring } = req.query;
      const companyId = req.user?.companyId;

      if (!companyId) {
        return res.status(400).json({
          success: false,
          message: 'Company ID is required'
        });
      }

      const result = await this.holidayService.getHolidays({
        companyId,
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        search: search as string,
        year: year ? parseInt(year as string) : undefined,
        isRecurring: isRecurring ? isRecurring === 'true' : undefined
      });

      res.status(200).json({
        success: true,
        message: 'Holidays retrieved successfully',
        data: result.holidays,
        pagination: result.pagination
      });
    } catch (error) {
      console.error('Error getting holidays:', error);
      ResponseHelper.internalError(res, 'Failed to retrieve holidays');
    }
  };

  /**
   * Get holiday by ID
   */
  public getHolidayById = async (req: ExtendedAuthRequest, res: Response) => {
    try {
      const { id } = req.params;
      const companyId = req.user?.companyId;

      if (!companyId) {
        return res.status(400).json({
          success: false,
          message: 'Company ID is required'
        });
      }

      const holiday = await this.holidayService.getHolidayById(id, companyId);

      if (!holiday) {
        return res.status(404).json({
          success: false,
          message: 'Holiday not found'
        });
      }

      res.status(200).json({
        success: true,
        message: 'Holiday retrieved successfully',
        data: holiday
      });
    } catch (error) {
      console.error('Error getting holiday by ID:', error);
      ResponseHelper.internalError(res, 'Failed to retrieve holiday');
    }
  };

  /**
   * Create a new holiday
   */
  public createHoliday = async (req: ExtendedAuthRequest, res: Response) => {
    try {
      const { name, date, description, isRecurring } = req.body;
      const companyId = req.user?.companyId;

      if (!companyId) {
        return res.status(400).json({
          success: false,
          message: 'Company ID is required'
        });
      }

      const holiday = await this.holidayService.createHoliday({
        name,
        date,
        description,
        isRecurring: isRecurring || false,
        companyId
      });

      res.status(201).json({
        success: true,
        message: 'Holiday created successfully',
        data: holiday
      });
    } catch (error) {
      console.error('Error creating holiday:', error);
      ResponseHelper.internalError(res, 'Failed to create holiday');
    }
  };

  /**
   * Update holiday
   */
  public updateHoliday = async (req: ExtendedAuthRequest, res: Response) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      const companyId = req.user?.companyId;

      if (!companyId) {
        return res.status(400).json({
          success: false,
          message: 'Company ID is required'
        });
      }

      const holiday = await this.holidayService.updateHoliday(id, updates, companyId);

      if (!holiday) {
        return res.status(404).json({
          success: false,
          message: 'Holiday not found'
        });
      }

      res.status(200).json({
        success: true,
        message: 'Holiday updated successfully',
        data: holiday
      });
    } catch (error) {
      console.error('Error updating holiday:', error);
      ResponseHelper.internalError(res, 'Failed to update holiday');
    }
  };

  /**
   * Delete holiday
   */
  public deleteHoliday = async (req: ExtendedAuthRequest, res: Response) => {
    try {
      const { id } = req.params;
      const companyId = req.user?.companyId;

      if (!companyId) {
        return res.status(400).json({
          success: false,
          message: 'Company ID is required'
        });
      }

      const deleted = await this.holidayService.deleteHoliday(id, companyId);

      if (!deleted) {
        return res.status(404).json({
          success: false,
          message: 'Holiday not found'
        });
      }

      res.status(200).json({
        success: true,
        message: 'Holiday deleted successfully'
      });
    } catch (error) {
      console.error('Error deleting holiday:', error);
      ResponseHelper.internalError(res, 'Failed to delete holiday');
    }
  };
}
