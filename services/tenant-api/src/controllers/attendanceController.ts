import { getDb } from '../utils/getDb';
import type { Request, Response } from 'express';
import { AttendanceService, type CreateAttendanceData, type UpdateAttendanceData, type AttendanceFilters } from '../services/attendanceService';
import { canViewAttendanceRecord } from '../utils/attendanceAccess';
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

      const attendanceData: CreateAttendanceData = {
        userId,
        date,
        checkIn,
        checkOut,
        status,
        notes,
        isManual
      };

      const result = await this.attendanceService.createAttendance(attendanceData, getDb(req));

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

      const result = await this.attendanceService.getAttendance(page, limit, filters, getDb(req));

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
      const id = req.params.id as string;
      if (!id) {
        res.status(400).json(errorResponse('Attendance ID is required'));
        return;
      }
      const db = getDb(req);
      const viewer = req.user!;
      const result = await this.attendanceService.getAttendanceById(id, db);

      if (!result.success || !result.data) {
        res.status(404).json(errorResponse(result.message));
        return;
      }

      const allowed = await canViewAttendanceRecord(
        db,
        viewer.userId,
        viewer.role,
        result.data.userId,
      );
      if (!allowed) {
        res.status(403).json(errorResponse('Access denied'));
        return;
      }

      res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Get attendance by ID controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  updateAttendance = async (req: Request, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const updateData: UpdateAttendanceData = {
        checkIn: req.body.checkIn ?? req.body.checkInTime,
        checkOut: req.body.checkOut ?? req.body.checkOutTime,
        status: req.body.status,
        notes: req.body.notes
      };

      const result = await this.attendanceService.updateAttendance(id, updateData, getDb(req));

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
      const id = req.params.id as string;
      const result = await this.attendanceService.deleteAttendance(id, getDb(req));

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
      const userId = req.user!.userId;
      const result = await this.attendanceService.checkIn(userId, getDb(req));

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
      const userId = req.user!.userId;
      const result = await this.attendanceService.checkOut(userId, getDb(req));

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
      const userId = req.user!.userId;
      const result = await this.attendanceService.getTodayAttendance(userId, getDb(req));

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
      const dateFrom = req.query.dateFrom as string;
      const dateTo = req.query.dateTo as string;

      // Cap date range to 90 days to prevent full-table scans
      if (dateFrom && dateTo) {
        const diffMs = new Date(dateTo).getTime() - new Date(dateFrom).getTime();
        const diffDays = diffMs / (1000 * 60 * 60 * 24);
        if (diffDays > 90) {
          res.status(400).json(errorResponse('Date range must not exceed 90 days'));
          return;
        }
      }

      const result = await this.attendanceService.getAttendanceStats(dateFrom, dateTo, getDb(req));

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
      const userId = req.params.userId as string;
      const result = await this.attendanceService.checkIn(userId, getDb(req));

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
      const userId = req.params.userId as string;
      const result = await this.attendanceService.checkOut(userId, getDb(req));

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
