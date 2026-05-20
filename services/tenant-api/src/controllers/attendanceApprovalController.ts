import { getDb } from '../utils/getDb';
import type { Request, Response } from 'express';
import { ManagerScopeError } from '../errors/scopeErrors';
import { AttendanceApprovalService } from '../services/attendanceApprovalService';
import { successResponse, errorResponse } from '../utils/response';

const approvalService = new AttendanceApprovalService();

export class AttendanceApprovalController {

  // Get pending approvals
  getPendingApprovals = async (req: Request, res: Response): Promise<void> => {
    try {
      const { role, userId: approverId } = req.user!;
      
      // Check if user has permission to approve
      if (!['ADMIN', 'HR', 'MANAGER'].includes(role)) {
        res.status(403).json(errorResponse('Insufficient permissions to view approvals'));
        return;
      }

      const approvals = await approvalService.getPendingApprovals(role, getDb(req), approverId);
      
      res.status(200).json(successResponse(approvals, 'Pending approvals retrieved successfully'));
    } catch (error) {
      console.error('Error fetching pending approvals:', error);
      res.status(500).json(errorResponse('Failed to fetch pending approvals'));
    }
  };

  // Get approval statistics
  getApprovalStats = async (req: Request, res: Response): Promise<void> => {
    try {
      const { role, userId: approverId } = req.user!;
      
      // Check if user has permission to view stats
      if (!['ADMIN', 'HR', 'MANAGER'].includes(role)) {
        res.status(403).json(errorResponse('Insufficient permissions to view approval statistics'));
        return;
      }

      const stats = await approvalService.getApprovalStats(role, getDb(req), approverId);
      
      res.status(200).json(successResponse(stats, 'Approval statistics retrieved successfully'));
    } catch (error) {
      console.error('Error fetching approval stats:', error);
      res.status(500).json(errorResponse('Failed to fetch approval statistics'));
    }
  };

  // Approve attendance
  approveAttendance = async (req: Request, res: Response): Promise<void> => {
    try {
      const { role, userId: approverId } = req.user!;
      const attendanceId = req.params.attendanceId as string;
      const { notes } = req.body;
      
      // Check if user has permission to approve
      if (!['ADMIN', 'HR', 'MANAGER'].includes(role)) {
        res.status(403).json(errorResponse('Insufficient permissions to approve attendance'));
        return;
      }

      const updatedAttendance = await approvalService.updateApprovalStatus(
        attendanceId,
        approverId,
        'APPROVED',
        getDb(req),
        notes,
        role,
      );

      res.status(200).json(successResponse(updatedAttendance, 'Attendance approved successfully'));
    } catch (error) {
      if (error instanceof ManagerScopeError) {
        res.status(403).json(errorResponse(error.message));
        return;
      }
      if (error instanceof Error && error.message === 'Attendance record not found') {
        res.status(404).json(errorResponse(error.message));
        return;
      }
      console.error('Error approving attendance:', error);
      res.status(500).json(errorResponse('Failed to approve attendance'));
    }
  };

  // Reject attendance
  rejectAttendance = async (req: Request, res: Response): Promise<void> => {
    try {
      const { role, userId: approverId } = req.user!;
      const attendanceId = req.params.attendanceId as string;
      const { notes } = req.body;
      
      // Check if user has permission to reject
      if (!['ADMIN', 'HR', 'MANAGER'].includes(role)) {
        res.status(403).json(errorResponse('Insufficient permissions to reject attendance'));
        return;
      }

      const updatedAttendance = await approvalService.updateApprovalStatus(
        attendanceId,
        approverId,
        'REJECTED',
        getDb(req),
        notes,
        role,
      );

      res.status(200).json(successResponse(updatedAttendance, 'Attendance rejected successfully'));
    } catch (error) {
      if (error instanceof ManagerScopeError) {
        res.status(403).json(errorResponse(error.message));
        return;
      }
      if (error instanceof Error && error.message === 'Attendance record not found') {
        res.status(404).json(errorResponse(error.message));
        return;
      }
      console.error('Error rejecting attendance:', error);
      res.status(500).json(errorResponse('Failed to reject attendance'));
    }
  };

  // Bulk approve
  bulkApprove = async (req: Request, res: Response): Promise<void> => {
    try {
      const { role, userId: approverId } = req.user!;
      const { attendanceIds, notes } = req.body;
      
      // Check if user has permission to approve
      if (!['ADMIN', 'HR', 'MANAGER'].includes(role)) {
        res.status(403).json(errorResponse('Insufficient permissions to approve attendance'));
        return;
      }

      if (!Array.isArray(attendanceIds) || attendanceIds.length === 0) {
        res.status(400).json(errorResponse('Invalid attendance IDs provided'));
        return;
      }

      const result = await approvalService.bulkUpdateApprovalStatus(
        attendanceIds,
        approverId,
        'APPROVED',
        getDb(req),
        notes,
        role,
      );

      res.status(200).json(successResponse(result, `${result.count} attendance records approved successfully`));
    } catch (error) {
      if (error instanceof ManagerScopeError) {
        res.status(403).json(errorResponse(error.message));
        return;
      }
      if (error instanceof Error && error.message === 'One or more attendance records were not found') {
        res.status(400).json(errorResponse(error.message));
        return;
      }
      console.error('Error bulk approving attendance:', error);
      res.status(500).json(errorResponse('Failed to bulk approve attendance'));
    }
  };

  // Bulk reject
  bulkReject = async (req: Request, res: Response): Promise<void> => {
    try {
      const { role, userId: approverId } = req.user!;
      const { attendanceIds, notes } = req.body;
      
      // Check if user has permission to reject
      if (!['ADMIN', 'HR', 'MANAGER'].includes(role)) {
        res.status(403).json(errorResponse('Insufficient permissions to reject attendance'));
        return;
      }

      if (!Array.isArray(attendanceIds) || attendanceIds.length === 0) {
        res.status(400).json(errorResponse('Invalid attendance IDs provided'));
        return;
      }

      const result = await approvalService.bulkUpdateApprovalStatus(
        attendanceIds,
        approverId,
        'REJECTED',
        getDb(req),
        notes,
        role,
      );

      res.status(200).json(successResponse(result, `${result.count} attendance records rejected successfully`));
    } catch (error) {
      if (error instanceof ManagerScopeError) {
        res.status(403).json(errorResponse(error.message));
        return;
      }
      if (error instanceof Error && error.message === 'One or more attendance records were not found') {
        res.status(400).json(errorResponse(error.message));
        return;
      }
      console.error('Error bulk rejecting attendance:', error);
      res.status(500).json(errorResponse('Failed to bulk reject attendance'));
    }
  };

  // Get attendances by approval status
  getAttendancesByStatus = async (req: Request, res: Response): Promise<void> => {
    try {
      const { role, userId: approverId } = req.user!;
      const status = req.params.status as string;
      
      // Check if user has permission to view
      if (!['ADMIN', 'HR', 'MANAGER'].includes(role)) {
        res.status(403).json(errorResponse('Insufficient permissions to view attendance records'));
        return;
      }

      if (!['PENDING', 'APPROVED', 'REJECTED'].includes(status)) {
        res.status(400).json(errorResponse('Invalid approval status'));
        return;
      }

      const attendances = await approvalService.getAttendancesByApprovalStatus(status as any, role, getDb(req), approverId);
      
      res.status(200).json(successResponse(attendances, `${status} attendances retrieved successfully`));
    } catch (error) {
      console.error('Error fetching attendances by status:', error);
      res.status(500).json(errorResponse('Failed to fetch attendances by status'));
    }
  };
}
