import { apiClient, ApiResponse, PaginatedResponse } from './api'

export interface LeaveType {
  id: string
  name: string
  description?: string
  maxDaysPerYear: number
  isPaid: boolean
  requiresApproval: boolean
  isActive: boolean
  companyId: string
  createdAt: string
  updatedAt: string
}

export interface CreateLeaveTypeData {
  name: string
  description?: string
  maxDaysPerYear: number
  isPaid?: boolean
  requiresApproval?: boolean
  isActive?: boolean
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

export interface LeaveTypeUsageStats {
  id: string
  name: string
  maxDaysPerYear: number
  totalDaysUsed: number
  thisYearDaysUsed: number
  remainingDays: number
  isActive: boolean
  totalRequests: number
}

class LeaveTypeApi {
  async createLeaveType(data: CreateLeaveTypeData): Promise<ApiResponse<LeaveType>> {
    return apiClient.createLeaveType(data);
  }

  async getLeaveTypes(filters?: LeaveTypeFilters): Promise<ApiResponse<LeaveType[]>> {
    return apiClient.getLeaveTypesList(filters);
  }

  async getLeaveTypeById(id: string): Promise<ApiResponse<LeaveType>> {
    return apiClient.getLeaveTypeById(id);
  }

  async updateLeaveType(id: string, data: UpdateLeaveTypeData): Promise<ApiResponse<LeaveType>> {
    return apiClient.updateLeaveType(id, data);
  }

  async deleteLeaveType(id: string): Promise<ApiResponse<any>> {
    return apiClient.deleteLeaveType(id);
  }

  async getLeaveTypeUsageStats(): Promise<ApiResponse<LeaveTypeUsageStats[]>> {
    return apiClient.getLeaveTypeUsageStats();
  }
}

export const leaveTypeApi = new LeaveTypeApi();
