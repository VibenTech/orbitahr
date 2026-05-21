"use client"

import { useState, useRef, useMemo } from "react"
import { useVirtualizer } from "@tanstack/react-virtual"
import { useDebounce } from "@/lib/hooks/use-debounce"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Search, Plus, Filter, Users, Building, Mail, Phone, RefreshCw, TrendingUp, Calendar, Trash2 } from "lucide-react"
import Link from "next/link"
import { useUser } from "@/lib/stores/auth-store"
import { useEmployeeList, useEmployeeDepartments, useEmployeesRollup, deriveEmployeeOrgStats, useDeleteEmployee } from "@/lib/hooks/use-employees"
import { getRoleBadgeColor } from "@/lib/role-utils"
import { BrandSpinner } from "@/components/ui/brand-spinner"

export default function EmployeesPage() {
  const user = useUser()
  const [searchTerm, setSearchTerm] = useState("")
  const debouncedSearch = useDebounce(searchTerm, 300)
  const [selectedDepartment, setSelectedDepartment] = useState("all")
  const [selectedRole, setSelectedRole] = useState("all")
  const [selectedStatus, setSelectedStatus] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)
  const [employeeToDelete, setEmployeeToDelete] = useState<{ id: string; name: string } | null>(null)

  const pageSize = 10

  const filtersDefault =
    debouncedSearch === "" &&
    selectedDepartment === "all" &&
    selectedRole === "all" &&
    selectedStatus === "all"

  const rollupQuery = useEmployeesRollup()

  const stats = useMemo(
    () => (rollupQuery.data ? deriveEmployeeOrgStats(rollupQuery.data) : undefined),
    [rollupQuery.data],
  )

  const filteredListQuery = useEmployeeList(
    {
      page: currentPage,
      limit: pageSize,
      ...(selectedDepartment !== "all" && { department: selectedDepartment }),
      ...(selectedRole !== "all" && { role: selectedRole }),
      ...(selectedStatus !== "all" && { status: selectedStatus }),
      ...(debouncedSearch && { search: debouncedSearch }),
    },
    { enabled: !filtersDefault },
  )

  const employees = useMemo(() => {
    if (!filtersDefault) return filteredListQuery.data?.employees ?? []
    const all = rollupQuery.data
    if (!all) return []
    const start = (currentPage - 1) * pageSize
    return all.slice(start, start + pageSize)
  }, [filtersDefault, filteredListQuery.data, rollupQuery.data, currentPage, pageSize])

  const pagination = useMemo(() => {
    if (!filtersDefault) return filteredListQuery.data?.pagination ?? null
    const all = rollupQuery.data
    if (!all) return null
    const total = all.length
    return {
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      page: currentPage,
      limit: pageSize,
    }
  }, [filtersDefault, filteredListQuery.data, rollupQuery.data, currentPage, pageSize])

  const employeesLoading = filtersDefault ? rollupQuery.isLoading : filteredListQuery.isLoading
  const employeesError = filtersDefault ? rollupQuery.error : filteredListQuery.error
  const refetchEmployees = () =>
    void (filtersDefault ? rollupQuery.refetch() : filteredListQuery.refetch())

  const { data: departments = [], isLoading: departmentsLoading } = useEmployeeDepartments()
  const deleteEmployeeMutation = useDeleteEmployee()

  const activeAdminCount = stats?.activeAdminCount ?? 0

  const tableScrollRef = useRef<HTMLDivElement>(null)
  const rowVirtualizer = useVirtualizer({
    count: employees.length,
    getScrollElement: () => tableScrollRef.current,
    estimateSize: () => 64,
    overscan: 8,
  })

  // Handle employee deletion
  const handleDeleteEmployee = (employeeId: string, employeeName: string) => {
    setEmployeeToDelete({ id: employeeId, name: employeeName })
  }

  const confirmDeleteEmployee = () => {
    if (!employeeToDelete) return
    deleteEmployeeMutation.mutate(employeeToDelete.id, {
      onSettled: () => setEmployeeToDelete(null),
    })
  }

  // Handle search
  const handleSearch = (value: string) => {
    setSearchTerm(value)
    setCurrentPage(1) // Reset to first page when searching
  }

  // Handle filter changes
  const handleFilterChange = (filterType: string, value: string) => {
    switch (filterType) {
      case 'department':
        setSelectedDepartment(value)
        break
      case 'role':
        setSelectedRole(value)
        break
      case 'status':
        setSelectedStatus(value)
        break
    }
    setCurrentPage(1) // Reset to first page when filtering
  }

  // Clear all filters
  const clearFilters = () => {
    setSearchTerm("")
    setSelectedDepartment("all")
    setSelectedRole("all")
    setSelectedStatus("all")
    setCurrentPage(1)
  }

  // Role badge colors: shared `getRoleBadgeColor` from role-utils (canonical UserRole)
  const getStatusBadgeColor = (isActive: boolean) => {
    return isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
  }

  const employmentTypeLabel: Record<string, string> = {
    FULL_TIME: "Full-time",
    PART_TIME: "Part-time",
    CONTRACTOR: "Contractor",
    INTERN: "Intern",
  }

  function EmploymentTypeBadge({ type }: { type?: string | null }) {
    const t = type ?? "FULL_TIME"
    const label = employmentTypeLabel[t] ?? t.replace(/_/g, " ")
    const cls =
      t === "CONTRACTOR"
        ? "border-amber-600/60 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100 dark:border-amber-500/50"
        : t === "INTERN"
          ? "border-violet-500/40 bg-violet-50 text-violet-900 dark:bg-violet-950/40 dark:text-violet-100"
          : t === "PART_TIME"
            ? "border-border text-muted-foreground"
            : "border-border text-muted-foreground"
    return (
      <Badge variant="outline" className={`text-xs font-medium ${cls}`}>
        {label}
      </Badge>
    )
  }

  if (employeesError) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="text-red-500 text-lg">Failed to load employees</div>
          <p className="text-muted-foreground">{employeesError.message}</p>
          <p className="text-sm text-muted-foreground">Please try refreshing the page or contact support if the issue persists.</p>
          <Button onClick={() => void refetchEmployees()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Retry
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Employees</h1>
          <p className="text-muted-foreground">Manage your team members and their information</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/employees/new">
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Employee
            </Button>
          </Link>
        </div>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Employees</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
              <p className="text-xs text-muted-foreground">
                {stats.active} active
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Departments</CardTitle>
              <Building className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{Object.keys(stats.byDepartment).length}</div>
              <p className="text-xs text-muted-foreground">
                Across organization
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Rate</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {stats.total > 0 ? Math.round((stats.active / stats.total) * 100) : 0}%
              </div>
              <p className="text-xs text-muted-foreground">
                Employee engagement
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">New This Month</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.newThisMonth ?? 0}</div>
              <p className="text-xs text-muted-foreground">
                Recent hires
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Search */}
            <div className="space-y-2">
              <Label htmlFor="employee-filter-search" className="text-sm font-medium">
                Search
              </Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                <Input
                  id="employee-filter-search"
                  placeholder="Search employees..."
                  value={searchTerm}
                  onChange={(e) => handleSearch(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            {/* Department Filter */}
            <div className="space-y-2">
              <Label htmlFor="employee-filter-department" className="text-sm font-medium">
                Department
              </Label>
              <Select value={selectedDepartment} onValueChange={(value) => handleFilterChange('department', value)}>
                <SelectTrigger id="employee-filter-department">
                  <SelectValue placeholder="All Departments" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Departments</SelectItem>
                  {departments.map((dept) => (
                    <SelectItem key={dept.id} value={dept.id}>
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Role Filter */}
            <div className="space-y-2">
              <Label htmlFor="employee-filter-role" className="text-sm font-medium">
                Role
              </Label>
              <Select value={selectedRole} onValueChange={(value) => handleFilterChange('role', value)}>
                <SelectTrigger id="employee-filter-role">
                  <SelectValue placeholder="All Roles" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Roles</SelectItem>
                  <SelectItem value="ADMIN">Admin</SelectItem>
                  <SelectItem value="MANAGER">Manager</SelectItem>
                  <SelectItem value="HR">HR</SelectItem>
                  <SelectItem value="EMPLOYEE">Employee</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Status Filter */}
            <div className="space-y-2">
              <Label htmlFor="employee-filter-status" className="text-sm font-medium">
                Status
              </Label>
              <Select value={selectedStatus} onValueChange={(value) => handleFilterChange('status', value)}>
                <SelectTrigger id="employee-filter-status">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Clear Filters */}
          <div className="flex justify-end mt-4">
            <Button variant="outline" onClick={clearFilters}>
              Clear Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Employees Table */}
      <Card>
        <CardHeader>
          <CardTitle>Employee List</CardTitle>
          <CardDescription>
            {employeesLoading
            ? 'Loading employees...'
            : pagination
              ? `${pagination.total} employee${pagination.total !== 1 ? 's' : ''} found`
              : `${employees.length} employees found`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {employeesLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="text-center space-y-2">
                <BrandSpinner />
                <p className="text-sm text-muted-foreground">Loading employees...</p>
              </div>
            </div>
          ) : employees.length === 0 ? (
            <div className="text-center py-8">
              <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No employees found</h3>
              <p className="text-muted-foreground mb-4">
                {searchTerm || selectedDepartment !== "all" || selectedRole !== "all" || selectedStatus !== "all"
                  ? "Try adjusting your filters to see more results."
                  : "Get started by adding your first employee."}
              </p>
              {!searchTerm && selectedDepartment === "all" && selectedRole === "all" && selectedStatus === "all" && (
                <Link href="/employees/new">
                  <Button>
                    <Plus className="mr-2 h-4 w-4" />
                    Add Employee
                  </Button>
                </Link>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <div
                ref={tableScrollRef}
                className="relative max-h-[min(70vh,560px)] overflow-auto rounded-md border"
              >
                <table className="w-full min-w-[1000px] caption-bottom text-sm">
                  <TableHeader className="sticky top-0 z-10 bg-background shadow-sm [&_tr]:border-b">
                    <TableRow className="flex w-full">
                      <TableHead className="flex-[2] min-w-[200px]">Employee</TableHead>
                      <TableHead className="flex w-[100px] shrink-0">Role</TableHead>
                      <TableHead className="flex w-[120px] shrink-0">Employment</TableHead>
                      <TableHead className="flex min-w-[120px] flex-1">Department</TableHead>
                      <TableHead className="flex min-w-[180px] flex-1">Contact</TableHead>
                      <TableHead className="flex w-[88px] shrink-0">Status</TableHead>
                      <TableHead className="flex w-[100px] shrink-0">Hire Date</TableHead>
                      <TableHead className="flex w-[160px] shrink-0 justify-end text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody
                    className="relative [&_tr]:border-b"
                    style={{ height: rowVirtualizer.getTotalSize(), display: 'block' }}
                  >
                    {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                      const employee = employees[virtualRow.index]
                      return (
                        <TableRow
                          key={employee.id}
                          data-index={virtualRow.index}
                          className="absolute left-0 flex w-full border-b"
                          style={{
                            transform: `translateY(${virtualRow.start}px)`,
                            height: virtualRow.size,
                          }}
                        >
                          <TableCell className="flex-[2] min-w-[200px]">
                            <div className="flex items-center space-x-3">
                              <Avatar className="h-8 w-8 shrink-0">
                                <AvatarImage src={employee.avatar} alt={`${employee.firstName} ${employee.lastName} avatar`} />
                                <AvatarFallback>
                                  {employee.firstName[0]}{employee.lastName[0]}
                                </AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <div className="font-medium">
                                  {employee.firstName} {employee.lastName}
                                </div>
                                <div className="text-sm text-muted-foreground">
                                  {employee.position?.title || 'No position'}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="flex w-[100px] shrink-0 items-center">
                            <Badge className={getRoleBadgeColor(employee.role)}>
                              {employee.role}
                            </Badge>
                          </TableCell>
                          <TableCell className="flex w-[120px] shrink-0 items-center">
                            <EmploymentTypeBadge type={(employee as { employmentType?: string }).employmentType} />
                          </TableCell>
                          <TableCell className="flex min-w-[120px] flex-1 items-center">
                            {employee.department?.name || 'No department'}
                          </TableCell>
                          <TableCell className="flex min-w-[180px] flex-1 items-center">
                            <div className="space-y-1">
                              <div className="flex items-center text-sm">
                                <Mail className="mr-1 h-3 w-3 shrink-0" />
                                <span className="truncate">{employee.email}</span>
                              </div>
                              {employee.phone && (
                                <div className="flex items-center text-sm text-muted-foreground">
                                  <Phone className="mr-1 h-3 w-3 shrink-0" />
                                  <span className="truncate">{employee.phone}</span>
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="flex w-[88px] shrink-0 items-center">
                            <Badge className={getStatusBadgeColor(employee.isActive)}>
                              {employee.isActive ? 'Active' : 'Inactive'}
                            </Badge>
                          </TableCell>
                          <TableCell className="flex w-[100px] shrink-0 items-center whitespace-nowrap">
                            {new Date(employee.hireDate).toLocaleDateString()}
                          </TableCell>
                          <TableCell className="ml-auto flex w-[160px] shrink-0 justify-end border-0 py-3">
                            <div className="flex items-center justify-end space-x-2">
                              <Link href={`/employees/${employee.id}`}>
                                <Button variant="outline" size="sm">
                                  View
                                </Button>
                              </Link>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:text-destructive"
                                onClick={() => handleDeleteEmployee(employee.id, `${employee.firstName} ${employee.lastName}`)}
                                disabled={
                                  deleteEmployeeMutation.isPending ||
                                  employee.id === user?.id ||
                                  (employee.role === 'ADMIN' && activeAdminCount <= 1)
                                }
                                title={
                                  employee.id === user?.id
                                    ? 'You cannot delete your own account'
                                    : employee.role === 'ADMIN' && activeAdminCount <= 1
                                      ? 'Cannot delete the last admin'
                                      : undefined
                                }
                                aria-label={
                                  employee.id === user?.id
                                    ? 'You cannot delete your own account'
                                    : employee.role === 'ADMIN' && activeAdminCount <= 1
                                      ? 'Cannot delete the last admin'
                                      : `Delete employee ${employee.firstName} ${employee.lastName}`
                                }
                              >
                                {deleteEmployeeMutation.isPending && employeeToDelete?.id === employee.id ? (
                                  <RefreshCw className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Trash2 className="h-4 w-4" />
                                )}
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Showing {((currentPage - 1) * pageSize) + 1}–{Math.min(currentPage * pageSize, pagination.total)} of {pagination.total}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)}>
              Previous
            </Button>
            <Button variant="outline" size="sm" disabled={currentPage >= pagination.totalPages} onClick={() => setCurrentPage(p => p + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}

      <AlertDialog open={!!employeeToDelete} onOpenChange={(open) => !open && setEmployeeToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete employee?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete {employeeToDelete?.name}. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteEmployeeMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                confirmDeleteEmployee()
              }}
              disabled={deleteEmployeeMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteEmployeeMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}