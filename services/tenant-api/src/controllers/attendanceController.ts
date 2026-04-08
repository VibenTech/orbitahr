import { getDb } from '../utils/getDb';
import type { Request, Response } from 'express';
import { AttendanceService, type CreateAttendanceData, type UpdateAttendanceData, type AttendanceFilters } from '../services/attendanceService';
import { successResponse, errorResponse } from '../utils/response';

export class AttendanceController {
  private attendanceService: AttendanceService;

  constructor() {
    this.attendanceService = new AttendanceService();
  }

  createAttendance = async (req: Request, res: Response): Promise<void> => {
    try {
      const {
        userId,
        date,
        checkIn,
        checkOut,
        status,
        notes,
        isManual
      } = req.body;

      const createdBy = (req as any).user.id;

      const attendanceData: CreateAttendanceData = {
        userId,
        date,
        checkIn,
        checkOut,
        status,
        notes,
        isManual
      };

      const result = await this.attendanceService.createAttendance(attendanceData, createdBy);

      if (result.success) {
        res.status(201).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Create attendance controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  getAttendance = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      
      const filters: AttendanceFilters = {
        userId: req.query.userId as string,
        departmentId: req.query.departmentId as string,
        status: req.query.status as string,
        dateFrom: req.query.dateFrom as string,
        dateTo: req.query.dateTo as string,
        search: req.query.search as string
      };

      const result = await this.attendanceService.getAttendance(companyId, page, limit, filters);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message, result.pagination));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Get attendance controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  getAttendanceById = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const companyId = (req as any).user.companyId;
      if (!id) {
         res.status(400).json(errorResponse('Attendance ID is required'));
      }
      const result = await this.attendanceService.getAttendanceById(id, companyId);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(404).json(errorResponse(result.message));
      }
    } catch (error) {
      console.error('Get attendance by ID controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  updateAttendance = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const companyId = (req as any).user.companyId;

      const updateData: UpdateAttendanceData = {
        checkIn: req.body.checkIn,
        checkOut: req.body.checkOut,
        status: req.body.status,
        notes: req.body.notes
      };

      const result = await this.attendanceService.updateAttendance(id, updateData, companyId);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Update attendance controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  deleteAttendance = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const companyId = (req as any).user.companyId;

      const result = await this.attendanceService.deleteAttendance(id, companyId);

      if (result.success) {
        res.status(200).json(successResponse(null, result.message));
      } else {
        res.status(404).json(errorResponse(result.message));
      }
    } catch (error) {
      console.error('Delete attendance controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  checkIn = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = (req as any).user.id;
      const companyId = (req as any).user.companyId;

      const result = await this.attendanceService.checkIn(userId, companyId);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Check in controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  checkOut = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = (req as any).user.id;
      const companyId = (req as any).user.companyId;

      const result = await this.attendanceService.checkOut(userId, companyId);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Check out controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  getTodayAttendance = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = (req as any).user.id;
      const companyId = (req as any).user.companyId;

      const result = await this.attendanceService.getTodayAttendance(userId, companyId);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Get today attendance controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  getAttendanceStats = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId;
      const dateFrom = req.query.dateFrom as string;
      const dateTo = req.query.dateTo as string;

      const result = await this.attendanceService.getAttendanceStats(companyId, dateFrom, dateTo);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Get attendance stats controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  // Admin/HR can check in/out for other users
  checkInForUser = async (req: Request, res: Response): Promise<void> => {
    try {
      const { userId } = req.params;
      const companyId = (req as any).user.companyId;

      const result = await this.attendanceService.checkIn(userId, companyId);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Check in for user controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  checkOutForUser = async (req: Request, res: Response): Promise<void> => {
    try {
      const { userId } = req.params;
      const companyId = (req as any).user.companyId;

      const result = await this.attendanceService.checkOut(userId, companyId);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Check out for user controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }
}
