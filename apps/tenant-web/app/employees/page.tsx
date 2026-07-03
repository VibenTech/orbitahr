"use client"

import { useState, useMemo } from "react"
import { useDebounce } from "@/lib/hooks/use-debounce"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { 
  Search, 
  Plus, 
  Filter, 
  Users, 
  Building, 
  Mail, 
  Phone, 
  RefreshCw, 
  TrendingUp, 
  Calendar, 
  Trash2, 
  Download, 
  Upload,
  FileText, 
  FileJson,
  ChevronDown,
  AlertCircle,
  CheckCircle2
} from "lucide-react"
import Link from "next/link"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { useEmployeeList, useEmployeeDepartments, useEmployeesRollup, deriveEmployeeOrgStats, useDeleteEmployee } from "@/lib/hooks/use-employees"
import { getRoleBadgeColor } from "@/lib/role-utils"
import { TableSkeleton } from "@/components/ui/skeletons"
import { toast } from "sonner"
import { useTranslation } from "react-i18next"

export default function EmployeesPage() {
  const { t } = useTranslation()
  const user = useUser()
  const hasPermission = useHasPermission()
  const [searchTerm, setSearchTerm] = useState("")
  const debouncedSearch = useDebounce(searchTerm, 300)
  const [selectedDepartment, setSelectedDepartment] = useState("all")
  const [selectedRole, setSelectedRole] = useState("all")
  const [selectedStatus, setSelectedStatus] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)
  const [employeeToDelete, setEmployeeToDelete] = useState<{ id: string; name: string } | null>(null)
  const [importResults, setImportResults] = useState<{ count: number; errors: string[] } | null>(null)
  const [isImporting, setIsImporting] = useState(false)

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

  // Handle export
  const handleExport = (format: 'csv' | 'pdf') => {
    toast.promise(
      new Promise((resolve) => {
        const url = `/api/exports/employees?format=${format}`
        window.location.href = url
        setTimeout(resolve, 2000)
      }),
      {
        loading: `Preparing your ${format.toUpperCase()} export...`,
        success: `${format.toUpperCase()} export started`,
        error: 'Export failed',
      }
    )
  }

  // Handle import
  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setIsImporting(true)
    const formData = new FormData()
    formData.append('file', file)

    try {
      const response = await fetch('/api/employees/import', {
        method: 'POST',
        body: formData,
      })
      const result = await response.json()
      if (result.success) {
        setImportResults(result.data)
        toast.success(result.message)
        void refetchEmployees()
      } else {
        toast.error(result.message || "Import failed")
      }
    } catch (error) {
      toast.error("An error occurred during import")
    } finally {
      setIsImporting(false)
      // Reset input
      e.target.value = ''
    }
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
          <div className="text-red-500 text-lg">{t('employees.failed_to_load', 'Failed to load employees')}</div>
          <p className="text-muted-foreground">{employeesError.message}</p>
          <p className="text-sm text-muted-foreground">{t('employees.retry_instruction', 'Please try refreshing the page or contact support if the issue persists.')}</p>
          <Button onClick={() => void refetchEmployees()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            {t('common.retry', 'Retry')}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 pt-2 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            {t('employees.title', 'Employees')}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">{t('employees.subtitle', 'Manage your team members and their information')}</p>
        </div>
        <div className="flex items-center gap-2">
          {hasPermission('employees:create') && (
            <div className="relative">
              <Input
                type="file"
                accept=".csv"
                className="hidden"
                id="csv-import"
                onChange={handleImport}
                disabled={isImporting}
              />
              <Button variant="outline" asChild disabled={isImporting}>
                <label htmlFor="csv-import" className="cursor-pointer flex items-center">
                  {isImporting ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                  {t('employees.import', 'Import')}
                </label>
              </Button>
            </div>
          )}

          {hasPermission('employees:export') && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  <Download className="mr-2 h-4 w-4" />
                  {t('employees.export', 'Export')}
                  <ChevronDown className="ml-2 h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>{t('employees.choose_format', 'Choose Format')}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => handleExport('csv')}>
                  <FileText className="mr-2 h-4 w-4" />
                  {t('employees.export_csv', 'Export as CSV')}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport('pdf')}>
                  <FileJson className="mr-2 h-4 w-4" />
                  {t('employees.export_pdf', 'Export as PDF')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {hasPermission('employees:create') && (
            <Link href="/employees/new">
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                {t('employees.add_employee', 'Add Employee')}
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t('dashboard.total_employees', 'Total Employees')}</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
              <p className="text-xs text-muted-foreground">
                {t('dashboard.active_count', '{{count}} active', { count: stats.active })}
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t('employees.department', 'Departments')}</CardTitle>
              <Building className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{Object.keys(stats.byDepartment).length}</div>
              <p className="text-xs text-muted-foreground">
                {t('employees.across_org', 'Across organization')}
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t('dashboard.attendance_rate', 'Active Rate')}</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {stats.total > 0 ? Math.round((stats.active / stats.total) * 100) : 0}%
              </div>
              <p className="text-xs text-muted-foreground">
                {t('employees.engagement', 'Employee engagement')}
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t('dashboard.new_this_month_title', 'New This Month')}</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.newThisMonth ?? 0}</div>
              <p className="text-xs text-muted-foreground">
                {t('dashboard.recent_hires', 'Recent hires')}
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
            {t('dashboard.filters', 'Filters')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Search */}
            <div className="space-y-2">
              <Label htmlFor="employee-filter-search" className="text-sm font-medium">
                {t('common.search', 'Search')}
              </Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                <Input
                  id="employee-filter-search"
                  placeholder={t('employees.search_placeholder', 'Search employees...')}
                  value={searchTerm}
                  onChange={(e) => handleSearch(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            {/* Department Filter */}
            <div className="space-y-2">
              <Label htmlFor="employee-filter-department" className="text-sm font-medium">
                {t('employees.department', 'Department')}
              </Label>
              <Select value={selectedDepartment} onValueChange={(value) => handleFilterChange('department', value)}>
                <SelectTrigger id="employee-filter-department">
                  <SelectValue placeholder={t('employees.all_departments', 'All Departments')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('employees.all_departments', 'All Departments')}</SelectItem>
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
                {t('employees.role', 'Role')}
              </Label>
              <Select value={selectedRole} onValueChange={(value) => handleFilterChange('role', value)}>
                <SelectTrigger id="employee-filter-role">
                  <SelectValue placeholder={t('employees.all_roles', 'All Roles')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('employees.all_roles', 'All Roles')}</SelectItem>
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
                {t('employees.status', 'Status')}
              </Label>
              <Select value={selectedStatus} onValueChange={(value) => handleFilterChange('status', value)}>
                <SelectTrigger id="employee-filter-status">
                  <SelectValue placeholder={t('employees.all_status', 'All Status')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('employees.all_status', 'All Status')}</SelectItem>
                  <SelectItem value="active">{t('employees.active', 'Active')}</SelectItem>
                  <SelectItem value="inactive">{t('employees.inactive', 'Inactive')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Clear Filters */}
          <div className="flex justify-end mt-4">
            <Button variant="outline" onClick={clearFilters}>
              {t('common.clear_filters', 'Clear Filters')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Employees Table */}
      <Card>
        <CardHeader>
          <CardTitle>{t('employees.list', 'Employee List')}</CardTitle>
          <CardDescription>
            {employeesLoading
            ? t('common.loading', 'Loading...')
            : pagination
              ? t('employees.found_count', '{{count}} employees found', { count: pagination.total })
              : t('employees.found_count', '{{count}} employees found', { count: employees.length })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {employeesLoading ? (
            <TableSkeleton rows={8} cols={6} />
          ) : employees.length === 0 ? (
            <div className="text-center py-8">
              <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">{t('employees.no_employees', 'No employees found')}</h3>
              <p className="text-muted-foreground mb-4">
                {searchTerm || selectedDepartment !== "all" || selectedRole !== "all" || selectedStatus !== "all"
                  ? t('employees.try_adjusting_filters', "Try adjusting your filters to see more results.")
                  : t('employees.get_started_add', "Get started by adding your first employee.")}
              </p>
              {!searchTerm && selectedDepartment === "all" && selectedRole === "all" && selectedStatus === "all" && hasPermission('employees:create') && (
                <Link href="/employees/new">
                  <Button>
                    <Plus className="mr-2 h-4 w-4" />
                    {t('employees.add_employee', 'Add Employee')}
                  </Button>
                </Link>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('employees.employee', 'Employee')}</TableHead>
                    <TableHead>{t('employees.role', 'Role')}</TableHead>
                    <TableHead>{t('employees.employment', 'Employment')}</TableHead>
                    <TableHead>{t('employees.department', 'Department')}</TableHead>
                    <TableHead>{t('employees.contact', 'Contact')}</TableHead>
                    <TableHead>{t('employees.status', 'Status')}</TableHead>
                    <TableHead>{t('employees.hire_date', 'Hire Date')}</TableHead>
                    <TableHead className="text-right">{t('employees.actions', 'Actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {employees.map((employee) => (
                    <TableRow key={employee.id}>
                      <TableCell>
                        <div className="flex items-center space-x-3">
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={employee.avatarUrl || employee.avatar} alt={`${employee.firstName} ${employee.lastName}`} />
                            <AvatarFallback>
                              {employee.firstName[0]}{employee.lastName[0]}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <div className="font-medium">
                              {employee.firstName} {employee.lastName}
                            </div>
                            <div className="text-sm text-muted-foreground truncate">
                              {employee.position?.title || t('employees.no_position', 'No position')}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={getRoleBadgeColor(employee.role)}>
                          {employee.role}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <EmploymentTypeBadge type={employee.employmentType} />
                      </TableCell>
                      <TableCell>
                        {employee.department?.name || t('employees.no_department', 'No department')}
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <div className="flex items-center text-xs">
                            <Mail className="mr-1 h-3 w-3 text-muted-foreground" />
                            {employee.email}
                          </div>
                          {employee.phone && (
                            <div className="flex items-center text-xs text-muted-foreground">
                              <Phone className="mr-1 h-3 w-3" />
                              {employee.phone}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={getStatusBadgeColor(employee.isActive)}>
                          {employee.isActive ? t('employees.active', 'Active') : t('employees.inactive', 'Inactive')}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {new Date(employee.hireDate).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <Link href={`/employees/${employee.id}`}>
                            <Button variant="outline" size="sm">
                              {t('common.view', 'View')}
                            </Button>
                          </Link>
                          {hasPermission('employees:delete') && (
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
                                  ? t('employees.cannot_delete_self', 'You cannot delete your own account')
                                  : employee.role === 'ADMIN' && activeAdminCount <= 1
                                    ? t('employees.cannot_delete_last_admin', 'Cannot delete the last admin')
                                    : undefined
                                  }
                            >
                              {deleteEmployeeMutation.isPending && employeeToDelete?.id === employee.id ? (
                                <RefreshCw className="h-3 w-3 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            {t('common.showing_range', 'Showing {{start}}–{{end}} of {{total}}', {
              start: ((currentPage - 1) * pageSize) + 1,
              end: Math.min(currentPage * pageSize, pagination.total),
              total: pagination.total
            })}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)}>
              {t('common.previous', 'Previous')}
            </Button>
            <Button variant="outline" size="sm" disabled={currentPage >= pagination.totalPages} onClick={() => setCurrentPage(p => p + 1)}>
              {t('common.next', 'Next')}
            </Button>
          </div>
        </div>
      )}

      <AlertDialog open={!!employeeToDelete} onOpenChange={(open) => !open && setEmployeeToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('employees.archive_confirm_title', 'Archive employee?')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('employees.archive_confirm_desc', 'This will deactivate the account for {{name}}. They will no longer be able to log in, but their historical data will be preserved.', { name: employeeToDelete?.name })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteEmployeeMutation.isPending}>{t('common.cancel', 'Cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                confirmDeleteEmployee()
              }}
              disabled={deleteEmployeeMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteEmployeeMutation.isPending ? t('employees.archiving', "Archiving...") : t('employees.archive', "Archive")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!importResults} onOpenChange={(open) => !open && setImportResults(null)}>
        <AlertDialogContent className="max-w-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
              {t('employees.import_results', 'Import Results')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t('employees.import_success', 'Successfully imported {{count}} employees.', { count: importResults?.count })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          
          {importResults?.errors && importResults.errors.length > 0 && (
            <div className="mt-4 space-y-2">
              <h4 className="text-sm font-medium flex items-center gap-2 text-amber-600">
                <AlertCircle className="h-4 w-4" />
                {t('employees.errors', 'Errors ({{count}})', { count: importResults.errors.length })}
              </h4>
              <div className="max-h-60 overflow-y-auto rounded-md border bg-muted/30 p-2 text-xs font-mono space-y-1">
                {importResults.errors.map((err, i) => (
                  <div key={i} className="text-destructive">{err}</div>
                ))}
              </div>
            </div>
          )}
          
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setImportResults(null)}>{t('common.close', 'Close')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
