import { PrismaClient } from '@prisma/client'
import type{ ApiResponse } from '../types'

const prisma = new PrismaClient()

export interface CreateLeaveTypeData {
  name: string
  description?: string
  maxDaysPerYear: number
  isPaid: boolean
  requiresApproval: boolean
  isActive: boolean
  companyId: string
}

export interface UpdateLeaveTypeData {
  name?: string
  description?: string
  maxDaysPerYear?: number
  isPaid?: boolean
  requiresApproval?: boolean
  isActive?: boolean
}

export interface LeaveTypeFilters {
  isActive?: boolean
  search?: string
}

export class LeaveTypeService {
  async createLeaveType(data: CreateLeaveTypeData): Promise<ApiResponse<any>> {
    try {
      // Check if leave type with same name already exists in company
      const existingLeaveType = await prisma.leaveType.findFirst({
        where: {
          name: data.name,
          companyId: data.companyId
        }
      })

      if (existingLeaveType) {
        return {
          success: false,
          message: 'Leave type with this name already exists'
        }
      }

      const leaveType = await prisma.leaveType.create({
        data: {
          name: data.name,
          description: data.description,
          maxDaysPerYear: data.maxDaysPerYear,
          isPaid: data.isPaid,
          requiresApproval: data.requiresApproval,
          isActive: data.isActive,
          companyId: data.companyId
        }
      })

      return {
        success: true,
        message: 'Leave type created successfully',
        data: leaveType
      }
    } catch (error) {
      console.error('Error creating leave type:', error)
      return {
        success: false,
        message: 'Failed to create leave type',
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }

  async getLeaveTypes(companyId: string, filters: LeaveTypeFilters = {}): Promise<ApiResponse<any[]>> {
    try {
      const where: any = {
        companyId
      }

      if (filters.isActive !== undefined) {
        where.isActive = filters.isActive
      }

      if (filters.search) {
        where.OR = [
          { name: { contains: filters.search, mode: 'insensitive' } },
          { description: { contains: filters.search, mode: 'insensitive' } }
        ]
      }

      const leaveTypes = await prisma.leaveType.findMany({
        where,
        orderBy: { name: 'asc' }
      })

      return {
        success: true,
        message: 'Leave types retrieved successfully',
        data: leaveTypes
      }
    } catch (error) {
      console.error('Error getting leave types:', error)
      return {
        success: false,
        message: 'Failed to retrieve leave types',
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }

  async getLeaveTypeById(id: string, companyId: string): Promise<ApiResponse<any>> {
    try {
      const leaveType = await prisma.leaveType.findFirst({
        where: {
          id,
          companyId
        }
      })

      if (!leaveType) {
        return {
          success: false,
          message: 'Leave type not found'
        }
      }

      return {
        success: true,
        message: 'Leave type retrieved successfully',
        data: leaveType
      }
    } catch (error) {
      console.error('Error getting leave type:', error)
      return {
        success: false,
        message: 'Failed to retrieve leave type',
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }

  async updateLeaveType(id: string, data: UpdateLeaveTypeData, companyId: string): Promise<ApiResponse<any>> {
    try {
      // Check if leave type exists and belongs to company
      const existingLeaveType = await prisma.leaveType.findFirst({
        where: {
          id,
          companyId
        }
      })

      if (!existingLeaveType) {
        return {
          success: false,
          message: 'Leave type not found'
        }
      }

      // If updating name, check for duplicates
      if (data.name && data.name !== existingLeaveType.name) {
        const duplicateLeaveType = await prisma.leaveType.findFirst({
          where: {
            name: data.name,
            companyId,
            id: { not: id }
          }
        })

        if (duplicateLeaveType) {
          return {
            success: false,
            message: 'Leave type with this name already exists'
          }
        }
      }

      const updatedLeaveType = await prisma.leaveType.update({
        where: { id },
        data: {
          ...data,
          updatedAt: new Date()
        }
      })

      return {
        success: true,
        message: 'Leave type updated successfully',
        data: updatedLeaveType
      }
    } catch (error) {
      console.error('Error updating leave type:', error)
      return {
        success: false,
        message: 'Failed to update leave type',
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }

  async deleteLeaveType(id: string, companyId: string): Promise<ApiResponse<any>> {
    try {
      // Check if leave type exists and belongs to company
      const existingLeaveType = await prisma.leaveType.findFirst({
        where: {
          id,
          companyId
        },
        include: {
          leaveRequests: true
        }
      })

      if (!existingLeaveType) {
        return {
          success: false,
          message: 'Leave type not found'
        }
      }

      // Check if there are any leave requests using this type
      if (existingLeaveType.leaveRequests.length > 0) {
        return {
          success: false,
          message: 'Cannot delete leave type that has associated leave requests. Please deactivate it instead.'
        }
      }

      await prisma.leaveType.delete({
        where: { id }
      })

      return {
        success: true,
        message: 'Leave type deleted successfully'
      }
    } catch (error) {
      console.error('Error deleting leave type:', error)
      return {
        success: false,
        message: 'Failed to delete leave type',
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }

  async getLeaveTypeUsageStats(companyId: string): Promise<ApiResponse<any>> {
    try {
      const leaveTypes = await prisma.leaveType.findMany({
        where: { companyId },
        include: {
          leaveRequests: {
            where: {
              status: 'ADMIN_APPROVED'
            },
            select: {
              daysRequested: true,
              startDate: true,
              endDate: true
            }
          }
        }
      })

      const stats = leaveTypes.map(leaveType => {
        const totalDaysUsed = leaveType.leaveRequests.reduce((sum, request) => {
          return sum + request.daysRequested
        }, 0)

        const currentYear = new Date().getFullYear()
        const thisYearRequests = leaveType.leaveRequests.filter(request => {
          const requestYear = new Date(request.startDate).getFullYear()
          return requestYear === currentYear
        })

        const thisYearDaysUsed = thisYearRequests.reduce((sum, request) => {
          return sum + request.daysRequested
        }, 0)

        return {
          id: leaveType.id,
          name: leaveType.name,
          maxDaysPerYear: leaveType.maxDaysPerYear,
          totalDaysUsed,
          thisYearDaysUsed,
          remainingDays: leaveType.maxDaysPerYear - thisYearDaysUsed,
          isActive: leaveType.isActive,
          totalRequests: leaveType.leaveRequests.length
        }
      })

      return {
        success: true,
        message: 'Leave type usage stats retrieved successfully',
        data: stats
      }
    } catch (error) {
      console.error('Error getting leave type usage stats:', error)
      return {
        success: false,
        message: 'Failed to retrieve leave type usage stats',
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }
}
