import type { Request, Response } from 'express';
import { HolidayService } from '../services/holidayService';
import { getDb } from '../utils/getDb';

const holidayService = new HolidayService();

export class HolidayController {
  getHolidays = async (req: Request, res: Response): Promise<void> => {
    try {
      const { page = '1', limit = '10', search, year, isRecurring } = req.query;
      const result = await holidayService.getHolidays(
        {
          page: parseInt(page as string),
          limit: parseInt(limit as string),
          search: search as string,
          year: year ? parseInt(year as string) : undefined,
          isRecurring: isRecurring !== undefined ? isRecurring === 'true' : undefined,
        },
        getDb(req),
      );
      res.json({ success: true, message: 'Holidays retrieved successfully', data: result.holidays, pagination: result.pagination });
    } catch (error) {
      res.status(500).json({ success: false, message: 'Failed to retrieve holidays' });
    }
  };

  getHolidayById = async (req: Request, res: Response): Promise<void> => {
    try {
      const holiday = await holidayService.getHolidayById(req.params['id'] as string, getDb(req));
      if (!holiday) {
        res.status(404).json({ success: false, message: 'Holiday not found' });
        return;
      }
      res.json({ success: true, message: 'Holiday retrieved successfully', data: holiday });
    } catch (error) {
      res.status(500).json({ success: false, message: 'Failed to retrieve holiday' });
    }
  };

  createHoliday = async (req: Request, res: Response): Promise<void> => {
    try {
      const { name, startDate, endDate, description, isRecurring } = req.body;
      const holiday = await holidayService.createHoliday(
        { name, startDate, endDate: endDate || startDate, description, isRecurring: isRecurring || false },
        getDb(req),
      );
      res.status(201).json({ success: true, message: 'Holiday created successfully', data: holiday });
    } catch (error: any) {
      const isValidation = error?.message?.includes('endDate must be');
      res.status(isValidation ? 400 : 500).json({ success: false, message: isValidation ? error.message : 'Failed to create holiday' });
    }
  };

  updateHoliday = async (req: Request, res: Response): Promise<void> => {
    try {
      const holiday = await holidayService.updateHoliday(req.params['id'] as string, req.body, getDb(req));
      if (!holiday) {
        res.status(404).json({ success: false, message: 'Holiday not found' });
        return;
      }
      res.json({ success: true, message: 'Holiday updated successfully', data: holiday });
    } catch (error: any) {
      const isValidation = error?.message?.includes('endDate must be');
      res.status(isValidation ? 400 : 500).json({ success: false, message: isValidation ? error.message : 'Failed to update holiday' });
    }
  };

  deleteHoliday = async (req: Request, res: Response): Promise<void> => {
    try {
      const deleted = await holidayService.deleteHoliday(req.params['id'] as string, getDb(req));
      if (!deleted) {
        res.status(404).json({ success: false, message: 'Holiday not found' });
        return;
      }
      res.json({ success: true, message: 'Holiday deleted successfully' });
    } catch (error) {
      res.status(500).json({ success: false, message: 'Failed to delete holiday' });
    }
  };

  getUpcomingHolidays = async (req: Request, res: Response): Promise<void> => {
    try {
      const limit = req.query['limit'] ? parseInt(req.query['limit'] as string) : 5;
      const holidays = await holidayService.getUpcomingHolidays(limit, getDb(req));
      res.json({ success: true, message: 'Upcoming holidays retrieved successfully', data: holidays });
    } catch (error) {
      res.status(500).json({ success: false, message: 'Failed to retrieve upcoming holidays' });
    }
  };
}
