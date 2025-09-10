"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Search, Plus, Filter, Users, Building, Mail, Phone, RefreshCw, TrendingUp, Calendar, UserCheck } from "lucide-react"
import Link from "next/link"
import { apiClient } from "@/lib/api"
import { useUser } from "@/lib/stores/auth-store"
import { toast } from "sonner"

interface Employee {
  id: string
  firstName: string
  lastName: string
  email: string
  phone?: string
  position?: string
  role: string
  department?: {
    id: string
    name: string
  }
  manager?: {
    id: string
    firstName: string
    lastName: string
  }
  hireDate: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

interface Department {
  id: string
  name: string
  description?: string
}

interface EmployeeStats {
  total: number
  active: number
  departments: number
  averageTenure: number
  newThisMonth: number
}

export default function EmployeesPage() {
  const user = useUser()
  const [employees, setEmployees] = useState<Employee[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [stats, setStats] = useState<EmployeeStats>({
    total: 0,
    active: 0,
    departments: 0,
    averageTenure: 0,
    newThisMonth: 0
  })
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedDepartment, setSelectedDepartment] = useState("all")
  const [selectedRole, setSelectedRole] = useState("all")
  const [selectedStatus, setSelectedStatus] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalCount, setTotalCount] = useState(0)

  // Load employees data
  const loadEmployees = async () => {
    try {
      setLoading(true)
      const query = {
        page: currentPage,
        limit: 10,
        ...(selectedDepartment !== "all" && { departmentId: selectedDepartment }),
        ...(selectedRole !== "all" && { role: selectedRole }),
        ...(selectedStatus !== "all" && { isActive: selectedStatus === "active" }),
        ...(searchTerm && { search: searchTerm })
      }

      const response = await apiClient.getEmployees(query)
      
      if (response.success) {
        setEmployees(response.data || [])
        if (response.pagination) {
          setTotalPages(response.pagination.totalPages)
          setTotalCount(response.pagination.total)
        }
      } else {
        toast.error(response.message || 'Failed to load employees')
      }
    } catch (error) {
      console.error('Error loading employees:', error)
      toast.error('Failed to load employees')
    } finally {
      setLoading(false)
    }
  }

  // Load departments
  const loadDepartments = async () => {
    try {
      const response = await apiClient.getDepartments()
      if (response.success) {
        setDepartments(response.data || [])
      }
    } catch (error) {
      console.error('Error loading departments:', error)
    }
  }

  // Calculate stats
  const calculateStats = (employeesData: Employee[], departmentsData: Department[]) => {
    const now = new Date()
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    
    const activeEmployees = employeesData.filter(emp => emp.isActive)
    const newThisMonth = employeesData.filter(emp => 
      new Date(emp.hireDate) >= thisMonth
    ).length

    // Calculate average tenure in years
    const totalTenure = employeesData.reduce((sum, emp) => {
      const hireDate = new Date(emp.hireDate)
      const tenureYears = (now.getTime() - hireDate.getTime()) / (1000 * 60 * 60 * 24 * 365)
      return sum + tenureYears
    }, 0)
    const averageTenure = employeesData.length > 0 ? totalTenure / employeesData.length : 0

    setStats({
      total: employeesData.length,
      active: activeEmployees.length,
      departments: departmentsData.length,
      averageTenure: Math.round(averageTenure * 10) / 10,
      newThisMonth
    })
  }

  // Load all data on component mount
  useEffect(() => {
    const loadData = async () => {
      await Promise.all([
        loadEmployees(),
        loadDepartments()
      ])
    }
    loadData()
  }, [currentPage, selectedDepartment, selectedRole, selectedStatus, searchTerm])

  // Update stats when data changes
  useEffect(() => {
    if (employees.length > 0 || departments.length > 0) {
      calculateStats(employees, departments)
    }
  }, [employees, departments])

  const handleRefresh = () => {
    loadEmployees()
    loadDepartments()
  }

  const getStatusBadge = (isActive: boolean) => {
    return isActive 
      ? "bg-green-100 text-green-800 hover:bg-green-200" 
      : "bg-red-100 text-red-800 hover:bg-red-200"
  }

  const getRoleBadge = (role: string) => {
    const variants = {
      ADMIN: "bg-purple-100 text-purple-800",
      MANAGER: "bg-blue-100 text-blue-800", 
      HR: "bg-orange-100 text-orange-800",
      EMPLOYEE: "bg-gray-100 text-gray-800"
    }
    return variants[role as keyof typeof variants] || variants.EMPLOYEE
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    })
  }

  const getInitials = (firstName: string, lastName: string) => {
    return `${firstName[0]}${lastName[0]}`.toUpperCase()
  }

  return (
    <div className="space-y-4 md:space-y-6 page-content">
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 w-full min-w-0">
        <div className="flex-1 min-w-0 lg:pr-8" style={{minWidth: 0, maxWidth: '100%'}}>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight break-words header-text">Employee Management</h1>
          <p className="text-muted-foreground text-sm sm:text-base break-words leading-relaxed header-text" style={{wordBreak: 'break-word', overflowWrap: 'break-word', whiteSpace: 'normal', maxWidth: '100%', minWidth: 0}}>Manage employee records and organizational structure</p>
        </div>
        <div className="flex items-center space-x-2 flex-shrink-0 lg:min-w-0">
          <Button variant="outline" onClick={handleRefresh} disabled={loading} size="sm" className="hidden lg:flex">
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button variant="outline" onClick={handleRefresh} disabled={loading} size="icon" className="lg:hidden">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
          <Button asChild size="sm">
            <Link href="/employees/new">
              <Plus className="mr-2 h-4 w-4" />
              <span className="hidden lg:inline">Add Employee</span>
              <span className="lg:hidden">Add</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 md:gap-6 w-full overflow-hidden">
        <Card className="hover:shadow-md transition-shadow duration-200 w-full dashboard-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 px-4 pt-4">
            <CardTitle className="text-sm font-medium text-muted-foreground truncate">Total Employees</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground flex-shrink-0 ml-2" />
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-2xl font-bold">{stats.total}</div>
            <p className="text-xs text-muted-foreground mt-1 break-words">
              <span className="text-green-600 font-medium">+{stats.newThisMonth}</span> this month
            </p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md transition-shadow duration-200 w-full dashboard-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 px-4 pt-4">
            <CardTitle className="text-sm font-medium text-muted-foreground truncate">Active Employees</CardTitle>
            <UserCheck className="h-4 w-4 text-muted-foreground flex-shrink-0 ml-2" />
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-2xl font-bold">{stats.active}</div>
            <p className="text-xs text-muted-foreground mt-1 break-words">
              {stats.total > 0 ? Math.round((stats.active / stats.total) * 100) : 0}% of total
            </p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md transition-shadow duration-200 w-full dashboard-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 px-4 pt-4">
            <CardTitle className="text-sm font-medium text-muted-foreground truncate">Departments</CardTitle>
            <Building className="h-4 w-4 text-muted-foreground flex-shrink-0 ml-2" />
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-2xl font-bold">{stats.departments}</div>
            <p className="text-xs text-muted-foreground mt-1 break-words">Active departments</p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md transition-shadow duration-200 w-full dashboard-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 px-4 pt-4">
            <CardTitle className="text-sm font-medium text-muted-foreground truncate">Avg. Tenure</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground flex-shrink-0 ml-2" />
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-2xl font-bold">{stats.averageTenure.toFixed(1)}</div>
            <p className="text-xs text-muted-foreground mt-1 break-words">years</p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md transition-shadow duration-200 w-full dashboard-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 px-4 pt-4">
            <CardTitle className="text-sm font-medium text-muted-foreground truncate">New Hires</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground flex-shrink-0 ml-2" />
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-2xl font-bold">{stats.newThisMonth}</div>
            <p className="text-xs text-muted-foreground mt-1 break-words">this month</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-3 md:gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search employees..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
              <SelectTrigger className="w-full md:w-48">
                <SelectValue placeholder="Department" />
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
            <Select value={selectedRole} onValueChange={setSelectedRole}>
              <SelectTrigger className="w-full md:w-48">
                <SelectValue placeholder="Role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                <SelectItem value="ADMIN">Admin</SelectItem>
                <SelectItem value="MANAGER">Manager</SelectItem>
                <SelectItem value="HR">HR</SelectItem>
                <SelectItem value="EMPLOYEE">Employee</SelectItem>
              </SelectContent>
            </Select>
            <Select value={selectedStatus} onValueChange={setSelectedStatus}>
              <SelectTrigger className="w-full md:w-48">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Employee Table */}
      <Card>
        <CardHeader>
          <CardTitle>Employee Directory</CardTitle>
          <CardDescription>
            {loading ? 'Loading...' : `${employees.length} of ${totalCount} employees`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="h-6 w-6 animate-spin mr-2" />
              Loading employees...
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden lg:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Position</TableHead>
                      <TableHead>Department</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Manager</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Hire Date</TableHead>
                      <TableHead>Contact</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {employees.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                          No employees found
                        </TableCell>
                      </TableRow>
                    ) : (
                      employees.map((employee) => (
                        <TableRow key={employee.id}>
                          <TableCell>
                            <div className="flex items-center space-x-3">
                              <Avatar className="h-8 w-8">
                                <AvatarImage src={employee.avatar || "/placeholder.svg"} />
                                <AvatarFallback>
                                  {getInitials(employee.firstName, employee.lastName)}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="font-medium">
                                  {employee.firstName} {employee.lastName}
                                </p>
                                <p className="text-sm text-muted-foreground">{employee.email}</p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>{employee.position || 'N/A'}</TableCell>
                          <TableCell>{employee.department?.name || 'N/A'}</TableCell>
                          <TableCell>
                            <Badge className={getRoleBadge(employee.role)}>
                              {employee.role}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {employee.manager 
                              ? `${employee.manager.firstName} ${employee.manager.lastName}`
                              : 'No Manager'
                            }
                          </TableCell>
                          <TableCell>
                            <Badge className={getStatusBadge(employee.isActive)}>
                              {employee.isActive ? 'Active' : 'Inactive'}
                            </Badge>
                          </TableCell>
                          <TableCell>{formatDate(employee.hireDate)}</TableCell>
                          <TableCell>
                            <div className="flex items-center space-x-2">
                              <Button variant="ghost" size="sm" asChild>
                                <Link href={`mailto:${employee.email}`}>
                                  <Mail className="h-4 w-4" />
                                </Link>
                              </Button>
                              {employee.phone && (
                                <Button variant="ghost" size="sm" asChild>
                                  <Link href={`tel:${employee.phone}`}>
                                    <Phone className="h-4 w-4" />
                                  </Link>
                                </Button>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Button variant="outline" size="sm" asChild>
                              <Link href={`/employees/${employee.id}`}>View</Link>
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Card View */}
              <div className="lg:hidden space-y-4">
                {employees.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No employees found
                  </div>
                ) : (
                  employees.map((employee) => (
                    <Card key={employee.id} className="p-4">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center space-x-3">
                          <Avatar className="h-10 w-10">
                            <AvatarImage src={employee.avatar || "/placeholder.svg"} />
                            <AvatarFallback>
                              {getInitials(employee.firstName, employee.lastName)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-semibold text-base">
                              {employee.firstName} {employee.lastName}
                            </p>
                            <p className="text-sm text-muted-foreground">{employee.email}</p>
                          </div>
                        </div>
                        <Badge className={getStatusBadge(employee.isActive)}>
                          {employee.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-3 text-sm mb-3">
                        <div>
                          <span className="text-muted-foreground">Position:</span>
                          <p className="font-medium">{employee.position || 'N/A'}</p>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Department:</span>
                          <p className="font-medium">{employee.department?.name || 'N/A'}</p>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Role:</span>
                          <div className="mt-1">
                            <Badge className={getRoleBadge(employee.role)}>
                              {employee.role}
                            </Badge>
                          </div>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Hire Date:</span>
                          <p className="font-medium">{formatDate(employee.hireDate)}</p>
                        </div>
                      </div>

                      {employee.manager && (
                        <div className="mb-3">
                          <span className="text-muted-foreground text-sm">Manager:</span>
                          <p className="text-sm font-medium">
                            {employee.manager.firstName} {employee.manager.lastName}
                          </p>
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-3 border-t">
                        <div className="flex space-x-2">
                          <Button variant="ghost" size="sm" asChild>
                            <Link href={`mailto:${employee.email}`}>
                              <Mail className="h-4 w-4" />
                            </Link>
                          </Button>
                          {employee.phone && (
                            <Button variant="ghost" size="sm" asChild>
                              <Link href={`tel:${employee.phone}`}>
                                <Phone className="h-4 w-4" />
                              </Link>
                            </Button>
                          )}
                        </div>
                        <Button variant="outline" size="sm" asChild>
                          <Link href={`/employees/${employee.id}`}>
                            View Details
                          </Link>
                        </Button>
                      </div>
                    </Card>
                  ))
                )}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between mt-4 gap-4">
                  <p className="text-sm text-muted-foreground text-center sm:text-left">
                    Page {currentPage} of {totalPages}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                      disabled={currentPage === 1}
                    >
                      <span className="hidden sm:inline">Previous</span>
                      <span className="sm:hidden">Prev</span>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                      disabled={currentPage === totalPages}
                    >
                      <span className="hidden sm:inline">Next</span>
                      <span className="sm:hidden">Next</span>
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}