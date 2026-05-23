"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  apiClient,
  Department,
  Manager,
  PublicHoliday,
  Position,
  AttendanceRules,
  Role,
  LeaveApprovalPolicy,
} from "@/lib/api"
import { toast } from "sonner"
import { useAuthStore } from "@/lib/stores/auth-store"

// Query Keys
export const settingsKeys = {
  all: ['settings'] as const,
  departments: () => [...settingsKeys.all, 'departments'] as const,
  managers: () => [...settingsKeys.all, 'managers'] as const,
  holidays: () => [...settingsKeys.all, 'holidays'] as const,
  positions: () => [...settingsKeys.all, 'positions'] as const,
  attendanceRules: () => [...settingsKeys.all, 'attendanceRules'] as const,
  roles: () => [...settingsKeys.all, 'roles'] as const,
  permissions: () => [...settingsKeys.all, 'permissions'] as const,
  contractTemplates: () => [...settingsKeys.all, 'contractTemplates'] as const,
  leaveTypes: () => [...settingsKeys.all, 'leaveTypes'] as const,
  leaveApprovalPolicy: () => [...settingsKeys.all, 'leaveApprovalPolicy'] as const,
}

/** Leave type row for settings UI (allowance = maxDaysPerYear). */
export type LeaveTypeSettings = {
  id: string
  name: string
  description?: string | null
  maxDaysPerYear: number
  allowance: number
  isPaid?: boolean
  requiresApproval?: boolean
  isActive: boolean
}

export type LeaveTypeSettingsInput = {
  name: string
  allowance: number
  isActive?: boolean
}

function mapLeaveTypeFromApi(row: Record<string, unknown>): LeaveTypeSettings {
  const maxDays = Number(row.maxDaysPerYear ?? row.allowance ?? 0)
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    description: row.description != null ? String(row.description) : null,
    maxDaysPerYear: maxDays,
    allowance: maxDays,
    isPaid: row.isPaid as boolean | undefined,
    requiresApproval: row.requiresApproval as boolean | undefined,
    isActive: row.isActive !== false,
  }
}

function mapLeaveTypeToApi(data: LeaveTypeSettingsInput) {
  return {
    name: data.name,
    maxDaysPerYear: data.allowance,
    isActive: data.isActive ?? true,
  }
}

export type ContractTemplate = {
  id: string
  name: string
  type: string
  body: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export type ContractTemplateInput = {
  name: string
  type: string
  body: string
  isActive?: boolean
}

// Utility function to invalidate all position-related queries
const invalidatePositionQueries = (queryClient: any) => {
  // Invalidate settings positions
  queryClient.invalidateQueries({ queryKey: settingsKeys.positions() })
  // Invalidate employee positions queries to auto-update employee forms
  queryClient.invalidateQueries({ queryKey: ['employees', 'positions'] })
  // Invalidate any other position-related queries
  queryClient.invalidateQueries({ queryKey: ['positions'] })
  // Also invalidate department-specific position queries
  queryClient.invalidateQueries({ queryKey: ['employees', 'positions', 'byDepartment'] })
}

// Utility function to invalidate all department-related queries
const invalidateDepartmentQueries = (queryClient: any) => {
  // Invalidate settings departments
  queryClient.invalidateQueries({ queryKey: settingsKeys.departments() })
  // Invalidate employee department queries to auto-update employee forms
  queryClient.invalidateQueries({ queryKey: ['employees', 'departments'] })
  // Invalidate any other department-related queries
  queryClient.invalidateQueries({ queryKey: ['departments'] })
}

// Department Hooks
export function useDepartments() {
  return useQuery({
    queryKey: settingsKeys.departments(),
    queryFn: async () => {
      const response = await apiClient.getDepartments()
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch departments')
      }
      return response.data || []
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

export function useCreateDepartment() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (departmentData: Omit<Department, 'id' | 'createdAt' | 'updatedAt' | 'manager' | '_count'>) => {
      const response = await apiClient.createDepartment(departmentData)
      if (!response.success) {
        throw new Error(response.message || 'Failed to create department')
      }
      return response.data
    },
    onSuccess: () => {
      invalidateDepartmentQueries(queryClient)
      toast.success('Department created successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to create department')
    },
  })
}

export function useUpdateDepartment() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<Omit<Department, 'id' | 'createdAt' | 'updatedAt' | 'manager' | '_count'>> }) => {
      const response = await apiClient.updateDepartment(id, updates)
      if (!response.success) {
        throw new Error(response.message || 'Failed to update department')
      }
      return response.data
    },
    onSuccess: () => {
      invalidateDepartmentQueries(queryClient)
      toast.success('Department updated successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update department')
    },
  })
}

export function useDeleteDepartment() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.deleteDepartment(id)
      if (!response.success) {
        throw new Error(response.message || 'Failed to delete department')
      }
      return response.data
    },
    onSuccess: () => {
      invalidateDepartmentQueries(queryClient)
      toast.success('Department deleted successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to delete department')
    },
  })
}

// Manager Hooks
export function useManagers() {
  return useQuery({
    queryKey: settingsKeys.managers(),
    queryFn: async () => {
      const response = await apiClient.getDepartmentManagers()
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch managers')
      }
      return response.data || []
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
  })
}

// Holiday Hooks
export function useHolidays() {
  return useQuery({
    queryKey: settingsKeys.holidays(),
    queryFn: async () => {
      const response = await apiClient.getHolidays()
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch holidays')
      }
      return response.data || []
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

export function useCreateHoliday() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (holidayData: Omit<PublicHoliday, 'id' | 'createdAt' | 'updatedAt'>) => {
      const response = await apiClient.createHoliday(holidayData)
      if (!response.success) {
        throw new Error(response.message || 'Failed to create holiday')
      }
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.holidays() })
      toast.success('Holiday created successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to create holiday')
    },
  })
}

export function useUpdateHoliday() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<Omit<PublicHoliday, 'id' | 'createdAt' | 'updatedAt'>> }) => {
      const response = await apiClient.updateHoliday(id, updates)
      if (!response.success) {
        throw new Error(response.message || 'Failed to update holiday')
      }
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.holidays() })
      toast.success('Holiday updated successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update holiday')
    },
  })
}

export function useDeleteHoliday() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.deleteHoliday(id)
      if (!response.success) {
        throw new Error(response.message || 'Failed to delete holiday')
      }
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.holidays() })
      toast.success('Holiday deleted successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to delete holiday')
    },
  })
}

// Position Hooks
export function usePositions() {
  return useQuery({
    queryKey: settingsKeys.positions(),
    queryFn: async () => {
      const response = await apiClient.getPositions({ limit: 1000 })
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch positions')
      }
      return response.data || []
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

export function useCreatePosition() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (positionData: {
      title: string
      description?: string
      departmentId?: string | null
      roleId?: string | null
      permissionIds?: string[]
      isActive?: boolean
    }) => {
      const response = await apiClient.createPosition(positionData)
      if (!response.success) {
        throw new Error(response.message || 'Failed to create position')
      }
      return response.data
    },
    onSuccess: () => {
      invalidatePositionQueries(queryClient)
      toast.success('Position created successfully!', {
        description: 'Position data will be automatically updated in employee forms.'
      })
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to create position')
    },
  })
}

export function useUpdatePosition() {
  const queryClient = useQueryClient()
  const refreshPermissions = useAuthStore((s) => s.refreshPermissions)

  return useMutation({
    mutationFn: async ({ id, updates }: {
      id: string
      updates: {
        title?: string
        description?: string
        departmentId?: string | null
        roleId?: string | null
        permissionIds?: string[]
        isActive?: boolean
        version?: number
      }
    }) => {
      const response = await apiClient.updatePosition(id, updates)
      if (!response.success) {
        throw new Error(response.message || 'Failed to update position')
      }
      return response.data
    },
    onSuccess: () => {
      invalidatePositionQueries(queryClient)
      refreshPermissions()
      toast.success('Position updated successfully!', {
        description: 'Position data will be automatically updated in employee forms.'
      })
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update position')
    },
  })
}

export function useDeletePosition() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.deletePosition(id)
      if (!response.success) {
        throw new Error(response.message || 'Failed to delete position')
      }
      return response.data
    },
    onSuccess: () => {
      invalidatePositionQueries(queryClient)
      toast.success('Position deleted successfully!', {
        description: 'Position data will be automatically updated in employee forms.'
      })
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to delete position')
    },
  })
}

// Attendance Rules Hooks
export function useAttendanceRules() {
  return useQuery({
    queryKey: settingsKeys.attendanceRules(),
    queryFn: async () => {
      const response = await apiClient.getAttendanceRules()
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch attendance rules')
      }
      return response.data
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
  })
}

export function useUpdateAttendanceRules() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (rules: AttendanceRules) => {
      const response = await apiClient.updateAttendanceRules(rules)
      if (!response.success) {
        throw new Error(response.message || 'Failed to update attendance rules')
      }
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.attendanceRules() })
      toast.success('Attendance rules updated successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update attendance rules')
    },
  })
}

export function useResetAttendanceRules() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.resetAttendanceRules()
      if (!response.success) {
        throw new Error(response.message || 'Failed to reset attendance rules')
      }
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.attendanceRules() })
      toast.success('Attendance rules reset to defaults!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to reset attendance rules')
    },
  })
}

// ── Roles & Permissions Hooks ──────────────────────────────────────────────

export function useRoles() {
  return useQuery({
    queryKey: settingsKeys.roles(),
    queryFn: async () => {
      const response = await apiClient.getRoles()
      if (!response.success) throw new Error(response.message || 'Failed to fetch roles')
      return response.data || []
    },
    staleTime: 5 * 60 * 1000,
  })
}

export function usePermissions() {
  return useQuery({
    queryKey: settingsKeys.permissions(),
    queryFn: async () => {
      const response = await apiClient.getPermissions()
      if (!response.success) throw new Error(response.message || 'Failed to fetch permissions')
      return response.data || []
    },
    staleTime: 30 * 60 * 1000,
  })
}

export function useCreateRole() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: { name: string; label: string; permissionIds: string[] }) => {
      const response = await apiClient.createRole(data)
      if (!response.success) throw new Error(response.message || 'Failed to create role')
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.roles() })
      toast.success('Role created successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to create role')
    },
  })
}

export function useUpdateRole() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, label, version }: { id: string; label: string; version?: number }) => {
      const response = await apiClient.updateRole(id, { label, version } as any)
      if (!response.success) throw new Error(response.message || 'Failed to update role')
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.roles() })
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update role')
    },
  })
}

export function useUpdateRolePermissions() {
  const queryClient = useQueryClient()
  const refreshPermissions = useAuthStore((s) => s.refreshPermissions)
  return useMutation({
    mutationFn: async ({ id, permissionIds }: { id: string; permissionIds: string[] }) => {
      const response = await apiClient.updateRolePermissions(id, permissionIds)
      if (!response.success) throw new Error(response.message || 'Failed to update permissions')
      return response.data as Role
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.roles() })
      refreshPermissions()
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to save permissions')
    },
  })
}

export function useDeleteRole() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.deleteRole(id)
      if (!response.success) throw new Error(response.message || 'Failed to delete role')
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.roles() })
      toast.success('Role deleted successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to delete role')
    },
  })
}

// ── Contract template hooks ───────────────────────────────────────────────────

export function useContractTemplates() {
  return useQuery({
    queryKey: settingsKeys.contractTemplates(),
    queryFn: async () => {
      const response = await apiClient.getContractTemplates()
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch contract templates')
      }
      return (response.data as ContractTemplate[]) || []
    },
    staleTime: 5 * 60 * 1000,
  })
}

export function useCreateContractTemplate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: ContractTemplateInput) => {
      const response = await apiClient.createContractTemplate(data)
      if (!response.success) {
        throw new Error(response.message || 'Failed to create contract template')
      }
      return response.data as ContractTemplate
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.contractTemplates() })
      toast.success('Contract template created successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to create contract template')
    },
  })
}

export function useUpdateContractTemplate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<ContractTemplateInput> }) => {
      const response = await apiClient.updateContractTemplate(id, updates)
      if (!response.success) {
        throw new Error(response.message || 'Failed to update contract template')
      }
      return response.data as ContractTemplate
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.contractTemplates() })
      toast.success('Contract template updated successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update contract template')
    },
  })
}

export function useDeleteContractTemplate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.deleteContractTemplate(id)
      if (!response.success) {
        throw new Error(response.message || 'Failed to delete contract template')
      }
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.contractTemplates() })
      toast.success('Contract template deleted successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to delete contract template')
    },
  })
}

// ── Leave types & approval policy hooks ─────────────────────────────────────

export function useLeaveTypes() {
  return useQuery({
    queryKey: settingsKeys.leaveTypes(),
    queryFn: async () => {
      const response = await apiClient.getLeaveTypesList()
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch leave types')
      }
      const rows = (response.data as Record<string, unknown>[]) || []
      return rows.map(mapLeaveTypeFromApi)
    },
    staleTime: 5 * 60 * 1000,
  })
}

export function useCreateLeaveType() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: LeaveTypeSettingsInput) => {
      const response = await apiClient.createLeaveType(mapLeaveTypeToApi(data))
      if (!response.success) {
        throw new Error(response.message || 'Failed to create leave type')
      }
      return mapLeaveTypeFromApi((response.data ?? {}) as Record<string, unknown>)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.leaveTypes() })
      toast.success('Leave type created successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to create leave type')
    },
  })
}

export function useUpdateLeaveType() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<LeaveTypeSettingsInput> }) => {
      const payload: Parameters<typeof apiClient.updateLeaveType>[1] = {}
      if (updates.name !== undefined) payload.name = updates.name
      if (updates.allowance !== undefined) payload.maxDaysPerYear = updates.allowance
      if (updates.isActive !== undefined) payload.isActive = updates.isActive

      const response = await apiClient.updateLeaveType(id, payload)
      if (!response.success) {
        throw new Error(response.message || 'Failed to update leave type')
      }
      return mapLeaveTypeFromApi((response.data ?? {}) as Record<string, unknown>)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.leaveTypes() })
      toast.success('Leave type updated successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update leave type')
    },
  })
}

export function useDeleteLeaveType() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.deleteLeaveType(id)
      if (!response.success) {
        throw new Error(response.message || 'Failed to delete leave type')
      }
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.leaveTypes() })
      toast.success('Leave type deleted successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to delete leave type')
    },
  })
}

export function useUpdateLeaveApprovalPolicy() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (policy: LeaveApprovalPolicy) => {
      const response = await apiClient.updateLeaveApprovalPolicy(policy)
      if (!response.success) {
        throw new Error(response.message || 'Failed to update leave approval policy')
      }
      return response.data as LeaveApprovalPolicy
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.leaveApprovalPolicy() })
      toast.success('Leave approval policy updated successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update leave approval policy')
    },
  })
}
