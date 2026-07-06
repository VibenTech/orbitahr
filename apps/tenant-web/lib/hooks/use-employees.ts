"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from 'react-i18next';
import type { QueryClient } from "@tanstack/react-query"
import type { UserRole } from "@/lib/role-utils"
import { isUserRole } from "@/lib/role-utils"
import { apiClient, User, Department, Position, type CreateEmployeeRequest } from "@/lib/api"
import { toUserRole } from "@/lib/role-utils"
import { dashboardKeys } from "@/lib/hooks/use-dashboard"
import { toast } from "sonner"

// Query Keys
export const employeeKeys = {
  all: ['employees'] as const,
  lists: () => [...employeeKeys.all, 'list'] as const,
  list: (filters: any) => [...employeeKeys.lists(), { filters }] as const,
  details: () => [...employeeKeys.all, 'detail'] as const,
  detail: (id: string) => [...employeeKeys.details(), id] as const,
  /** Org-wide employee snapshot (limit 9999) — stats + unfiltered list slice share this key. */
  rollup: () => [...employeeKeys.all, 'rollup'] as const,
  departments: () => [...employeeKeys.all, 'departments'] as const,
  positions: () => [...employeeKeys.all, 'positions'] as const,
  managers: () => [...employeeKeys.all, 'managers'] as const,
  team: (managerId: string) => [...employeeKeys.all, 'team', managerId] as const,
  orgChart: () => [...employeeKeys.all, 'orgChart'] as const,
  /** `/employees` list: one observer for parallel rollup + departments fetches (PERF-008). */
  listPageBootstrap: () => [...employeeKeys.all, 'listPageBootstrap'] as const,
}

/** Keep org-wide employee caches coherent after mutations (rollup + list page bootstrap + filtered lists). */
export function invalidateEmployeeRosterCaches(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: employeeKeys.lists() })
  void queryClient.invalidateQueries({ queryKey: employeeKeys.rollup() })
  void queryClient.invalidateQueries({ queryKey: employeeKeys.listPageBootstrap() })
}

/** Deterministic subset of filters for react-query keys (semantic equality regardless of key order) */
function sortedEmployeeFilters(query: {
  page?: number
  limit?: number
  search?: string
  department?: string
  role?: string
  status?: string
  manager?: string
}): Record<string, string | number> {
  const out: Record<string, string | number> = {}
  for (const key of Object.keys(query).sort() as Array<keyof typeof query>) {
    const value = query[key]
    if (value !== undefined) out[key as string] = value
  }
  return out
}

function parseEmployeeRoleFilter(role: string | undefined): UserRole | undefined {
  if (!role?.trim()) return undefined
  const u = role.trim().toUpperCase()
  return isUserRole(u) ? u : undefined
}

/** Full-tenant employee list for org-wide stats and unfiltered client-side paging (same cap as prior stats query). */
export function useEmployeesRollup() {
  const { t } = useTranslation();
  return useQuery({
    queryKey: employeeKeys.rollup(),
    queryFn: async () => {
      const response = await apiClient.getEmployees({ limit: 9999 })
      if (!response.success) {
        throw new Error(response.message || t("employees.errors.fetch_failed", "Failed to fetch employees"))
      }
      return (response.data || []) as User[]
    },
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
  })
}

export type EmployeesListPageBootstrap = {
  employees: User[]
  departments: Department[]
}

/**
 * Employees index page bootstrap: parallel `getEmployees(limit 9999)` + `getDepartments` behind one react-query observer
 * (avoids duplicated refetch/markers versus separate rollup + departments hooks).
 */
export function useEmployeesListPageBootstrap() {
  const { t } = useTranslation();
  return useQuery({
    queryKey: employeeKeys.listPageBootstrap(),
    queryFn: async () => {
      const [empRes, deptRes] = await Promise.all([
        apiClient.getEmployees({ limit: 9999 }),
        apiClient.getDepartments({ isActive: true }),
      ])
      if (!empRes.success) {
        throw new Error(empRes.message || t("employees.errors.fetch_failed", "Failed to fetch employees"))
      }
      if (!deptRes.success) {
        throw new Error(deptRes.message || t("employees.errors.fetch_departments_failed", "Failed to fetch departments"))
      }
      return {
        employees: (empRes.data || []) as User[],
        departments: deptRes.data || [],
      }
    },
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
  })
}

export type EmployeeOrgStats = {
  total: number
  active: number
  inactive: number
  newThisMonth: number
  activeAdminCount: number
  byRole: Record<UserRole, number>
  byDepartment: Record<string, number>
}

export function deriveEmployeeOrgStats(employees: User[]): EmployeeOrgStats {
  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)

  return {
    total: employees.length,
    active: employees.filter((emp) => emp.isActive === true).length,
    inactive: employees.filter((emp) => emp.isActive === false).length,
    newThisMonth: employees.filter((emp) => emp.hireDate && new Date(emp.hireDate) >= monthStart).length,
    activeAdminCount: employees.filter(
      (emp) => toUserRole(emp.role) === 'ADMIN' && emp.isActive === true,
    ).length,
    byRole: {
      ADMIN: employees.filter((emp) => toUserRole(emp.role) === 'ADMIN').length,
      MANAGER: employees.filter((emp) => toUserRole(emp.role) === 'MANAGER').length,
      HR: employees.filter((emp) => toUserRole(emp.role) === 'HR').length,
      EMPLOYEE: employees.filter((emp) => toUserRole(emp.role) === 'EMPLOYEE').length,
    },
    byDepartment: employees.reduce<Record<string, number>>((acc, emp) => {
      const dept = emp.departmentId || "No Department"
      acc[dept] = (acc[dept] || 0) + 1
      return acc
    }, {}),
  }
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
  const { t } = useTranslation();
  const cacheKey = sortedEmployeeFilters(query)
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
    queryKey: employeeKeys.list(cacheKey),
    queryFn: async () => {
      const response = await apiClient.getEmployees(apiQuery)
      if (!response.success) {
        throw new Error(response.message || t("employees.errors.fetch_failed", "Failed to fetch employees"))
      }
      return response.data || []
    },
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: true,
  })
}

export function useTeammates() {
  const { t } = useTranslation();
  return useQuery({
    queryKey: ['communication', 'teammates'],
    queryFn: async () => {
      const response = await apiClient.getTeammates()
      if (!response.success) {
        // Return empty array rather than throwing — a failed teammates fetch
        // should NOT crash the whole communication page into the error boundary
        return []
      }
      return response.data || []
    },
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
  })
}

// Paginated employee list — returns both the employee array and pagination metadata
export function useEmployeeList(
  query: {
    page?: number
    limit?: number
    search?: string
    department?: string
    role?: string
    status?: string
  } = {},
  options?: { enabled?: boolean },
) {
  const { t } = useTranslation();
  const cacheKey = sortedEmployeeFilters(query)
  const { status, department, role, ...rest } = query
  const roleFilter = parseEmployeeRoleFilter(role)
  const apiQuery = {
    ...rest,
    ...(department && { departmentId: department }),
    ...(status === 'active' && { isActive: true }),
    ...(status === 'inactive' && { isActive: false }),
    ...(roleFilter && { role: roleFilter }),
  }
  const enabled = options?.enabled ?? true
  return useQuery({
    queryKey: [...employeeKeys.list(cacheKey), 'paginated'],
    queryFn: async () => {
      const response = await apiClient.getEmployees(apiQuery)
      if (!response.success) {
        throw new Error(response.message || t("employees.errors.fetch_failed", "Failed to fetch employees"))
      }
      return {
        employees: response.data || [],
        pagination: response.pagination ?? null,
      }
    },
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: true,
    enabled,
  })
}

// Team Members Query (for managers — fetches employees assigned to this manager)
export function useTeamMembers(managerId: string) {
  const { t } = useTranslation();
  return useQuery({
    queryKey: employeeKeys.team(managerId),
    queryFn: async () => {
      const response = await apiClient.getTeamMembers(managerId)
      if (!response.success) {
        throw new Error(response.message || t("employees.errors.fetch_team_failed", "Failed to fetch team members"))
      }
      return response.data || []
    },
    enabled: !!managerId,
    staleTime: 2 * 60 * 1000,
  })
}

// Single Employee Query
export function useEmployee(id: string) {
  const { t } = useTranslation();
  return useQuery({
    queryKey: employeeKeys.detail(id),
    queryFn: async () => {
      const response = await apiClient.getEmployee(id)
      if (!response.success) {
        throw new Error(response.message || t("employees.errors.fetch_detail_failed", "Failed to fetch employee"))
      }
      return response.data
    },
    enabled: !!id,
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

// Departments Query
export function useEmployeeDepartments() {
  const { t } = useTranslation();
  return useQuery({
    queryKey: employeeKeys.departments(),
    queryFn: async () => {
      const response = await apiClient.getDepartments({ isActive: true })
      if (!response.success) {
        throw new Error(response.message || t("employees.errors.fetch_departments_failed", "Failed to fetch departments"))
      }
      return response.data || []
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
  })
}

// Positions Query
export function useEmployeePositions() {
  const { t } = useTranslation();
  return useQuery({
    queryKey: employeeKeys.positions(),
    queryFn: async () => {
      const response = await apiClient.getPositions()
      if (!response.success) {
        throw new Error(response.message || t("employees.errors.fetch_positions_failed", "Failed to fetch positions"))
      }
      return response.data || []
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
  })
}

// Positions by Department Query
export function useEmployeePositionsByDepartment(departmentId?: string) {
  const { t } = useTranslation();
  return useQuery({
    queryKey: [...employeeKeys.positions(), 'byDepartment', departmentId],
    queryFn: async () => {
      const response = await apiClient.getPositions({ 
        departmentId: departmentId || undefined,
        isActive: true 
      })
      if (!response.success) {
        throw new Error(response.message || t("employees.errors.fetch_positions_failed", "Failed to fetch positions"))
      }
      return response.data || []
    },
    enabled: !!departmentId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

// Managers Query
export function useEmployeeManagers() {
  const { t } = useTranslation();
  return useQuery({
    queryKey: employeeKeys.managers(),
    queryFn: async () => {
      const response = await apiClient.getDepartmentManagers()
      if (!response.success) {
        throw new Error(response.message || t("employees.errors.fetch_managers_failed", "Failed to fetch managers"))
      }
      return response.data || []
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
  })
}

// Create Employee Mutation
export function useCreateEmployee() {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (employeeData: CreateEmployeeRequest) => {
      const response = await apiClient.createEmployee(employeeData)
      if (!response.success) {
        throw new Error(response.message || t("employees.toast.error_create", "Failed to create employee"))
      }
      return response.data
    },
    onSuccess: () => {
      invalidateEmployeeRosterCaches(queryClient)
      queryClient.invalidateQueries({ queryKey: dashboardKeys.admin() })
      toast.success(t("employees.toast.success_create", "Employee created successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("employees.toast.error_create", "Failed to create employee"))
    },
  })
}

// Update Employee Mutation
export function useUpdateEmployee() {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<Omit<User, 'id' | 'createdAt' | 'updatedAt' | 'avatar' | 'department' | 'position'>> }) => {
      const response = await apiClient.updateEmployee(id, updates)
      if (!response.success) {
        throw new Error(response.message || t("employees.toast.error_update", "Failed to update employee"))
      }
      return response.data
    },
    onSuccess: (data, variables) => {
      // Invalidate employee lists
      queryClient.invalidateQueries({ queryKey: employeeKeys.lists() })
      queryClient.invalidateQueries({ queryKey: employeeKeys.rollup() })
      // Invalidate specific employee detail
      queryClient.invalidateQueries({ queryKey: employeeKeys.detail(variables.id) })
      toast.success(t("employees.toast.success_update", "Employee updated successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("employees.toast.error_update", "Failed to update employee"))
    },
  })
}

// Delete Employee Mutation
export function useDeleteEmployee() {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.deleteEmployee(id)
      if (!response.success) {
        throw new Error(response.message || t("employees.toast.error_delete", "Failed to delete employee"))
      }
      return response.data
    },
    onSuccess: () => {
      // Invalidate all employee lists
      queryClient.invalidateQueries({ queryKey: employeeKeys.lists() })
      queryClient.invalidateQueries({ queryKey: employeeKeys.rollup() })
      toast.success(t("employees.toast.success_delete", "Employee deleted successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("employees.toast.error_delete", "Failed to delete employee"))
    },
  })
}

// Bulk Actions
export function useBulkDeleteEmployees() {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (ids: string[]) => {
      // This would need to be implemented in the API client
      const promises = ids.map(id => apiClient.deleteEmployee(id))
      const results = await Promise.all(promises)
      
      const failed = results.filter(result => !result.success)
      if (failed.length > 0) {
        throw new Error(t("employees.errors.bulk_delete_failed", { count: failed.length, defaultValue: "Failed to delete {{count}} employees" }))
      }
      
      return results
    },
    onSuccess: () => {
      // Invalidate all employee lists
      queryClient.invalidateQueries({ queryKey: employeeKeys.lists() })
      queryClient.invalidateQueries({ queryKey: employeeKeys.rollup() })
      toast.success(t("employees.toast.success_bulk_delete", "Selected employees deleted successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("employees.toast.error_bulk_delete", "Failed to delete selected employees"))
    },
  })
}

// Employee Status Update
export function useUpdateEmployeeStatus() {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' }) => {
      const isActive = status === 'ACTIVE'
      const response = await apiClient.updateEmployee(id, { isActive })
      if (!response.success) {
        throw new Error(response.message || t("employees.toast.error_status_update", "Failed to update employee status"))
      }
      return response.data
    },
    onSuccess: (data, variables) => {
      // Invalidate employee lists
      queryClient.invalidateQueries({ queryKey: employeeKeys.lists() })
      queryClient.invalidateQueries({ queryKey: employeeKeys.rollup() })
      // Invalidate specific employee detail
      queryClient.invalidateQueries({ queryKey: employeeKeys.detail(variables.id) })
      toast.success(t("employees.toast.success_status_update", { status: variables.status.toLowerCase(), defaultValue: "Employee {{status}} successfully!" }))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("employees.toast.error_status_update", "Failed to update employee status"))
    },
  })
}

// Employee Role Update
export function useUpdateEmployeeRole() {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ id, role }: { id: string; role: UserRole }) => {
      const response = await apiClient.updateEmployee(id, { role })
      if (!response.success) {
        throw new Error(response.message || t("employees.toast.error_role_update", "Failed to update employee role"))
      }
      return response.data
    },
    onSuccess: (data, variables) => {
      // Invalidate employee lists
      queryClient.invalidateQueries({ queryKey: employeeKeys.lists() })
      queryClient.invalidateQueries({ queryKey: employeeKeys.rollup() })
      // Invalidate specific employee detail
      queryClient.invalidateQueries({ queryKey: employeeKeys.detail(variables.id) })
      toast.success(t("employees.toast.success_role_update", { role: variables.role, defaultValue: "Employee role updated to {{role}} successfully!" }))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("employees.toast.error_role_update", "Failed to update employee role"))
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
  const { t } = useTranslation();
  return useQuery({
    queryKey: employeeKeys.list({ search: searchTerm }),
    queryFn: async () => {
      const response = await apiClient.getEmployees({ search: searchTerm })
      if (!response.success) {
        throw new Error(response.message || t("employees.errors.search_failed", "Failed to search employees"))
      }
      return response.data || []
    },
    enabled: searchTerm.length > 2, // Only search when term is longer than 2 characters
    staleTime: 1 * 60 * 1000, // 1 minute
  })
}

export function useOrgChart() {
  const { t } = useTranslation();
  return useQuery({
    queryKey: employeeKeys.orgChart(),
    queryFn: async () => {
      const response = await apiClient.request<any>('/api/employees/org-chart')
      if (!response.success) {
        throw new Error(response.message || t("employees.errors.fetch_org_chart_failed", "Failed to fetch org chart"))
      }
      return response.data
    },
    staleTime: 5 * 60 * 1000,
  })
}
