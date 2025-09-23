import { Request, Response } from 'express'
import { LeaveTypeService, CreateLeaveTypeData, UpdateLeaveTypeData, LeaveTypeFilters } from '../services/leaveTypeService'
import { successResponse, errorResponse } from '../utils/response'

export class LeaveTypeController {
  private leaveTypeService: LeaveTypeService

  constructor() {
    this.leaveTypeService = new LeaveTypeService()
  }

  createLeaveType = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId
      const userRole = (req as any).user.role

      // Only admin and HR can create leave types
      if (userRole !== 'ADMIN' && userRole !== 'HR') {
        res.status(403).json(errorResponse('Access denied. Only admin and HR can manage leave types.'))
        return
      }

      const leaveTypeData: CreateLeaveTypeData = {
        name: req.body.name,
        description: req.body.description,
        maxDaysPerYear: req.body.maxDaysPerYear,
        isPaid: req.body.isPaid ?? true,
        requiresApproval: req.body.requiresApproval ?? true,
        isActive: req.body.isActive ?? true,
        companyId
      }

      const result = await this.leaveTypeService.createLeaveType(leaveTypeData)

      if (result.success) {
        res.status(201).json(successResponse(result.data, result.message))
      } else {
        res.status(400).json(errorResponse(result.message, result.error))
      }
    } catch (error) {
      console.error('Create leave type controller error:', error)
      res.status(500).json(errorResponse('Internal server error'))
    }
  }

  getLeaveTypes = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId
      const userRole = (req as any).user.role

      // Only admin and HR can view leave type management
      if (userRole !== 'ADMIN' && userRole !== 'HR') {
        res.status(403).json(errorResponse('Access denied. Only admin and HR can view leave type management.'))
        return
      }

      const filters: LeaveTypeFilters = {
        isActive: req.query.isActive ? req.query.isActive === 'true' : undefined,
        search: req.query.search as string
      }

      const result = await this.leaveTypeService.getLeaveTypes(companyId, filters)

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message))
      } else {
        res.status(400).json(errorResponse(result.message, result.error))
      }
    } catch (error) {
      console.error('Get leave types controller error:', error)
      res.status(500).json(errorResponse('Internal server error'))
    }
  }

  getLeaveTypeById = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId
      const userRole = (req as any).user.role
      const { id } = req.params

      // Only admin and HR can view leave type details
      if (userRole !== 'ADMIN' && userRole !== 'HR') {
        res.status(403).json(errorResponse('Access denied. Only admin and HR can view leave type details.'))
        return
      }

      const result = await this.leaveTypeService.getLeaveTypeById(id, companyId)

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message))
      } else {
        res.status(404).json(errorResponse(result.message, result.error))
      }
    } catch (error) {
      console.error('Get leave type by ID controller error:', error)
      res.status(500).json(errorResponse('Internal server error'))
    }
  }

  updateLeaveType = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId
      const userRole = (req as any).user.role
      const { id } = req.params

      // Only admin and HR can update leave types
      if (userRole !== 'ADMIN' && userRole !== 'HR') {
        res.status(403).json(errorResponse('Access denied. Only admin and HR can update leave types.'))
        return
      }

      const updateData: UpdateLeaveTypeData = {
        name: req.body.name,
        description: req.body.description,
        maxDaysPerYear: req.body.maxDaysPerYear,
        isPaid: req.body.isPaid,
        requiresApproval: req.body.requiresApproval,
        isActive: req.body.isActive
      }

      const result = await this.leaveTypeService.updateLeaveType(id, updateData, companyId)

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message))
      } else {
        res.status(400).json(errorResponse(result.message, result.error))
      }
    } catch (error) {
      console.error('Update leave type controller error:', error)
      res.status(500).json(errorResponse('Internal server error'))
    }
  }

  deleteLeaveType = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId
      const userRole = (req as any).user.role
      const { id } = req.params

      // Only admin can delete leave types
      if (userRole !== 'ADMIN') {
        res.status(403).json(errorResponse('Access denied. Only admin can delete leave types.'))
        return
      }

      const result = await this.leaveTypeService.deleteLeaveType(id, companyId)

      if (result.success) {
        res.status(200).json(successResponse(null, result.message))
      } else {
        res.status(400).json(errorResponse(result.message, result.error))
      }
    } catch (error) {
      console.error('Delete leave type controller error:', error)
      res.status(500).json(errorResponse('Internal server error'))
    }
  }

  getLeaveTypeUsageStats = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId
      const userRole = (req as any).user.role

      // Only admin and HR can view usage stats
      if (userRole !== 'ADMIN' && userRole !== 'HR') {
        res.status(403).json(errorResponse('Access denied. Only admin and HR can view leave type usage stats.'))
        return
      }

      const result = await this.leaveTypeService.getLeaveTypeUsageStats(companyId)

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message))
      } else {
        res.status(400).json(errorResponse(result.message, result.error))
      }
    } catch (error) {
      console.error('Get leave type usage stats controller error:', error)
      res.status(500).json(errorResponse('Internal server error'))
    }
  }
}
