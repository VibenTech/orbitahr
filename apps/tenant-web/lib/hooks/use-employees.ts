"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { apiClient, User, Department, Position, type CreateEmployeeRequest, type FilterQuery } from "@/lib/api"
import { dashboardKeys } from "@/lib/hooks/use-dashboard"
import { toast } from "sonner"

// Query Keys
export const employeeKeys = {
  all: ['employees'] as const,
  lists: () => [...employeeKeys.all, 'list'] as const,
  list: (filters: any) => [...employeeKeys.lists(), { filters }] as const,
  details: () => [...employeeKeys.all, 'detail'] as const,
  detail: (id: string) => [...employeeKeys.details(), id] as const,
  stats: () => [...employeeKeys.all, 'stats'] as const,
  departments: () => [...employeeKeys.all, 'departments'] as const,
  positions: () => [...employeeKeys.all, 'positions'] as const,
  managers: () => [...employeeKeys.all, 'managers'] as const,
  team: (managerId: string) => [...employeeKeys.all, 'team', managerId] as const,
}

function parseEmployeeRoleFilter(role: string | undefined): FilterQuery["role"] | undefined {
  if (!role?.trim()) return undefined
  const u = role.trim().toUpperCase()
  if (u === "ADMIN" || u === "MANAGER" || u === "HR" || u === "EMPLOYEE") return u
  return undefined
}

// Employee List Query (returns flat array — use useEmployeeList for pagination metadata)
export function useEmployees(query: {
  page?: number
  limit?: number
  search?: string
  department?: string
  role?: string
  status?: string
  manager?: string
} = {}) {
  const { status, department, role, ...rest } = query
  const roleFilter = parseEmployeeRoleFilter(role)
  const apiQuery = {
    ...rest,
    ...(department && { departmentId: department }),
    ...(status === 'active' && { isActive: true }),
    ...(status === 'inactive' && { isActive: false }),
    ...(roleFilter && { role: roleFilter }),
  }
  return useQuery({
    queryKey: employeeKeys.list(query),
    queryFn: async () => {
      const response = await apiClient.getEmployees(apiQuery)
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch employees')
      }
      return response.data || []
    },
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: true,
  })
}

// Paginated employee list — returns both the employee array and pagination metadata
export function useEmployeeList(query: {
  page?: number
  limit?: number
  search?: string
  department?: string
  role?: string
  status?: string
} = {}) {
  const { status, department, role, ...rest } = query
  const roleFilter = parseEmployeeRoleFilter(role)
  const apiQuery = {
    ...rest,
    ...(department && { departmentId: department }),
    ...(status === 'active' && { isActive: true }),
    ...(status === 'inactive' && { isActive: false }),
    ...(roleFilter && { role: roleFilter }),
  }
  return useQuery({
    queryKey: [...employeeKeys.list(query), 'paginated'],
    queryFn: async () => {
      const response = await apiClient.getEmployees(apiQuery)
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch employees')
      }
      return {
        employees: response.data || [],
        pagination: response.pagination ?? null,
      }
    },
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: true,
  })
}

// Team Members Query (for managers — fetches employees assigned to this manager)
export function useTeamMembers(managerId: string) {
  return useQuery({
    queryKey: employeeKeys.team(managerId),
    queryFn: async () => {
      const response = await apiClient.getTeamMembers(managerId)
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch team members')
      }
      return response.data || []
    },
    enabled: !!managerId,
    staleTime: 2 * 60 * 1000,
  })
}

// Single Employee Query
export function useEmployee(id: string) {
  return useQuery({
    queryKey: employeeKeys.detail(id),
    queryFn: async () => {
      const response = await apiClient.getEmployee(id)
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch employee')
      }
      return response.data
    },
    enabled: !!id,
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

// Departments Query
export function useEmployeeDepartments() {
  return useQuery({
    queryKey: employeeKeys.departments(),
    queryFn: async () => {
      const response = await apiClient.getDepartments({ isActive: true })
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch departments')
      }
      return response.data || []
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
  })
}

// Positions Query
export function useEmployeePositions() {
  return useQuery({
    queryKey: employeeKeys.positions(),
    queryFn: async () => {
      const response = await apiClient.getPositions()
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch positions')
      }
      return response.data || []
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
  })
}

// Positions by Department Query
export function useEmployeePositionsByDepartment(departmentId?: string) {
  return useQuery({
    queryKey: [...employeeKeys.positions(), 'byDepartment', departmentId],
    queryFn: async () => {
      const response = await apiClient.getPositions({ 
        departmentId: departmentId || undefined,
        isActive: true 
      })
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch positions')
      }
      return response.data || []
    },
    enabled: !!departmentId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

// Managers Query
export function useEmployeeManagers() {
  return useQuery({
    queryKey: employeeKeys.managers(),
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

// Create Employee Mutation
export function useCreateEmployee() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (employeeData: CreateEmployeeRequest) => {
      const response = await apiClient.createEmployee(employeeData)
      if (!response.success) {
        throw new Error(response.message || 'Failed to create employee')
      }
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: employeeKeys.lists() })
      queryClient.invalidateQueries({ queryKey: employeeKeys.stats() })
      queryClient.invalidateQueries({ queryKey: dashboardKeys.admin() })
      toast.success('Employee created successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to create employee')
    },
  })
}

// Update Employee Mutation
export function useUpdateEmployee() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<Omit<User, 'id' | 'createdAt' | 'updatedAt' | 'avatar' | 'department' | 'position'>> }) => {
      const response = await apiClient.updateEmployee(id, updates)
      if (!response.success) {
        throw new Error(response.message || 'Failed to update employee')
      }
      return response.data
    },
    onSuccess: (data, variables) => {
      // Invalidate employee lists
      queryClient.invalidateQueries({ queryKey: employeeKeys.lists() })
      queryClient.invalidateQueries({ queryKey: employeeKeys.stats() })
      // Invalidate specific employee detail
      queryClient.invalidateQueries({ queryKey: employeeKeys.detail(variables.id) })
      toast.success('Employee updated successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update employee')
    },
  })
}

// Delete Employee Mutation
export function useDeleteEmployee() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.deleteEmployee(id)
      if (!response.success) {
        throw new Error(response.message || 'Failed to delete employee')
      }
      return response.data
    },
    onSuccess: () => {
      // Invalidate all employee lists
      queryClient.invalidateQueries({ queryKey: employeeKeys.lists() })
      queryClient.invalidateQueries({ queryKey: employeeKeys.stats() })
      toast.success('Employee deleted successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to delete employee')
    },
  })
}

// Bulk Actions
export function useBulkDeleteEmployees() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (ids: string[]) => {
      // This would need to be implemented in the API client
      const promises = ids.map(id => apiClient.deleteEmployee(id))
      const results = await Promise.all(promises)
      
      const failed = results.filter(result => !result.success)
      if (failed.length > 0) {
        throw new Error(`Failed to delete ${failed.length} employees`)
      }
      
      return results
    },
    onSuccess: () => {
      // Invalidate all employee lists
      queryClient.invalidateQueries({ queryKey: employeeKeys.lists() })
      queryClient.invalidateQueries({ queryKey: employeeKeys.stats() })
      toast.success('Selected employees deleted successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to delete selected employees')
    },
  })
}

// Employee Status Update
export function useUpdateEmployeeStatus() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' }) => {
      const isActive = status === 'ACTIVE'
      const response = await apiClient.updateEmployee(id, { isActive })
      if (!response.success) {
        throw new Error(response.message || 'Failed to update employee status')
      }
      return response.data
    },
    onSuccess: (data, variables) => {
      // Invalidate employee lists
      queryClient.invalidateQueries({ queryKey: employeeKeys.lists() })
      queryClient.invalidateQueries({ queryKey: employeeKeys.stats() })
      // Invalidate specific employee detail
      queryClient.invalidateQueries({ queryKey: employeeKeys.detail(variables.id) })
      toast.success(`Employee ${variables.status.toLowerCase()} successfully!`)
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update employee status')
    },
  })
}

// Employee Role Update
export function useUpdateEmployeeRole() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ id, role }: { id: string; role: 'ADMIN' | 'MANAGER' | 'HR' | 'EMPLOYEE' }) => {
      const response = await apiClient.updateEmployee(id, { role })
      if (!response.success) {
        throw new Error(response.message || 'Failed to update employee role')
      }
      return response.data
    },
    onSuccess: (data, variables) => {
      // Invalidate employee lists
      queryClient.invalidateQueries({ queryKey: employeeKeys.lists() })
      queryClient.invalidateQueries({ queryKey: employeeKeys.stats() })
      // Invalidate specific employee detail
      queryClient.invalidateQueries({ queryKey: employeeKeys.detail(variables.id) })
      toast.success(`Employee role updated to ${variables.role} successfully!`)
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update employee role')
    },
  })
}

// Utility function to invalidate all employee data
export function useInvalidateEmployees() {
  const queryClient = useQueryClient()
  
  return () => {
    queryClient.invalidateQueries({ queryKey: employeeKeys.all })
  }
}

// Search Employees
export function useSearchEmployees(searchTerm: string) {
  return useQuery({
    queryKey: employeeKeys.list({ search: searchTerm }),
    queryFn: async () => {
      const response = await apiClient.getEmployees({ search: searchTerm })
      if (!response.success) {
        throw new Error(response.message || 'Failed to search employees')
      }
      return response.data || []
    },
    enabled: searchTerm.length > 2, // Only search when term is longer than 2 characters
    staleTime: 1 * 60 * 1000, // 1 minute
  })
}

// Employee Statistics
export function useEmployeeStats() {
  return useQuery({
    queryKey: employeeKeys.stats(),
    queryFn: async () => {
      const response = await apiClient.getEmployees({ limit: 9999 })
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch employee stats')
      }
      
      const employees = response.data || []

      const now = new Date()
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)

      // Calculate stats from employee data
      const stats = {
        total: employees.length,
        active: employees.filter((emp: User) => emp.isActive === true).length,
        inactive: employees.filter((emp: User) => emp.isActive === false).length,
        newThisMonth: employees.filter((emp: User) => emp.hireDate && new Date(emp.hireDate) >= monthStart).length,
        byRole: {
          ADMIN: employees.filter((emp: User) => emp.role === 'ADMIN').length,
          MANAGER: employees.filter((emp: User) => emp.role === 'MANAGER').length,
          HR: employees.filter((emp: User) => emp.role === 'HR').length,
          EMPLOYEE: employees.filter((emp: User) => emp.role === 'EMPLOYEE').length,
        },
        byDepartment: employees.reduce((acc: any, emp: User) => {
          const dept = emp.departmentId || 'No Department'
          acc[dept] = (acc[dept] || 0) + 1
          return acc
        }, {}),
      }
      
      return stats
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}
