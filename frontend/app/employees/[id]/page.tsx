"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Separator } from "@/components/ui/separator"
import { 
  ArrowLeft, 
  Mail, 
  Phone, 
  MapPin, 
  Calendar, 
  User, 
  Building, 
  Users, 
  Edit, 
  Trash2, 
  DollarSign, 
  Clock, 
  Briefcase,
  Home,
  Globe,
  CreditCard,
  TrendingUp
} from "lucide-react"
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
  avatar?: string
  department?: {
    id: string
    name: string
  }
  manager?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  hireDate: string
  dateOfBirth?: string
  address?: string
  city?: string
  country?: string
  isActive: boolean
  jobType?: 'ONSITE' | 'REMOTE' | 'HYBRID'
  workingHours?: number
  basicSalary?: number
  salary?: number
  company?: {
    id: string
    name: string
  }
  salaryAllowances?: Array<{
    id: string
    name: string
    amount: number
    isActive: boolean
  }>
  createdAt?: string
  updatedAt?: string
}

export default function EmployeeDetailPage() {
  const params = useParams()
  const router = useRouter()
  const user = useUser()
  const [employee, setEmployee] = useState<Employee | null>(null)
  const [loading, setLoading] = useState(true)

  const employeeId = params.id as string

  useEffect(() => {
    if (employeeId) {
      loadEmployee()
    }
  }, [employeeId])

  const loadEmployee = async () => {
    try {
      setLoading(true)
      const response = await apiClient.getEmployeeById(employeeId)
      
      if (response.success && response.data) {
        setEmployee(response.data)
      } else {
        toast.error(response.message || 'Employee not found')
        router.push('/employees')
      }
    } catch (error) {
      console.error('Error loading employee:', error)
      toast.error('Failed to load employee details')
      router.push('/employees')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!employee) return
    
    if (confirm(`Are you sure you want to delete ${employee.firstName} ${employee.lastName}?`)) {
      try {
        const response = await apiClient.deleteEmployee(employee.id)
        
        if (response.success) {
          toast.success('Employee deleted successfully')
          router.push('/employees')
        } else {
          toast.error(response.message || 'Failed to delete employee')
        }
      } catch (error) {
        console.error('Error deleting employee:', error)
        toast.error('Failed to delete employee')
      }
    }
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

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A'
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  }

  const getInitials = (firstName: string, lastName: string) => {
    return `${firstName[0]}${lastName[0]}`.toUpperCase()
  }

  const calculateTenure = (hireDate: string) => {
    const now = new Date()
    const hire = new Date(hireDate)
    const diffTime = Math.abs(now.getTime() - hire.getTime())
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    const years = Math.floor(diffDays / 365)
    const months = Math.floor((diffDays % 365) / 30)
    
    if (years > 0) {
      return `${years} year${years > 1 ? 's' : ''} ${months > 0 ? `and ${months} month${months > 1 ? 's' : ''}` : ''}`
    }
    return `${months} month${months > 1 ? 's' : ''}`
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount)
  }

  const getJobTypeBadge = (jobType?: string) => {
    const variants = {
      ONSITE: "bg-blue-100 text-blue-800",
      REMOTE: "bg-green-100 text-green-800",
      HYBRID: "bg-purple-100 text-purple-800"
    }
    return variants[jobType as keyof typeof variants] || "bg-gray-100 text-gray-800"
  }

  const calculateTotalSalary = () => {
    if (!employee) return 0
    const basic = employee.basicSalary || 0
    const allowances = employee.salaryAllowances?.reduce((sum, allowance) => sum + allowance.amount, 0) || 0
    return basic + allowances
  }

  const getFullAddress = () => {
    if (!employee) return 'N/A'
    const parts = [employee.address, employee.city, employee.country].filter(Boolean)
    return parts.length > 0 ? parts.join(', ') : 'N/A'
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading employee details...</p>
        </div>
      </div>
    )
  }

  if (!employee) {
    return (
      <div className="text-center py-8">
        <p className="text-muted-foreground">Employee not found</p>
        <Button asChild className="mt-4">
          <Link href="/employees">Back to Employees</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-4 md:space-y-6 p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <Button variant="outline" size="sm" asChild>
            <Link href="/employees">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back
            </Link>
          </Button>
          <div>
            <h1 className="font-serif font-bold text-2xl sm:text-3xl">
              {employee.firstName} {employee.lastName}
            </h1>
            <p className="text-muted-foreground text-sm sm:text-base">
              {employee.position || 'Employee'}
            </p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Button variant="outline" asChild className="w-full sm:w-auto">
            <Link href={`/employees/${employee.id}/edit`}>
              <Edit className="mr-2 h-4 w-4" />
              Edit
            </Link>
          </Button>
          {(user?.role === 'ADMIN' || user?.role === 'HR') && (
            <Button variant="destructive" onClick={handleDelete} className="w-full sm:w-auto">
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </Button>
          )}
        </div>
      </div>

      {/* Mobile: Stack all cards vertically */}
      <div className="lg:hidden space-y-4">
        {/* Basic Information Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <User className="h-5 w-5" />
              Basic Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center space-x-4">
              <Avatar className="h-16 w-16">
                <AvatarImage src={employee.avatar || "/placeholder.svg"} />
                <AvatarFallback className="text-lg">
                  {getInitials(employee.firstName, employee.lastName)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <h3 className="text-lg font-semibold truncate">
                  {employee.firstName} {employee.lastName}
                </h3>
                <p className="text-muted-foreground text-sm truncate">{employee.email}</p>
                <div className="flex flex-wrap gap-2 mt-2">
                  <Badge className={getRoleBadge(employee.role)}>
                    {employee.role}
                  </Badge>
                  <Badge className={getStatusBadge(employee.isActive)}>
                    {employee.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                  {employee.jobType && (
                    <Badge className={getJobTypeBadge(employee.jobType)}>
                      {employee.jobType}
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Contact Information Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Mail className="h-5 w-5" />
              Contact Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              <span className="text-sm break-all">{employee.email}</span>
            </div>
            {employee.phone && (
              <div className="flex items-center gap-3">
                <Phone className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <span className="text-sm">{employee.phone}</span>
              </div>
            )}
            <div className="flex items-start gap-3">
              <MapPin className="h-4 w-4 text-muted-foreground flex-shrink-0 mt-0.5" />
              <span className="text-sm">{getFullAddress()}</span>
            </div>
          </CardContent>
        </Card>

        {/* Employment Details Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Building className="h-5 w-5" />
              Employment Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Position</p>
                <p className="text-sm">{employee.position || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Department</p>
                <p className="text-sm">{employee.department?.name || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Hire Date</p>
                <p className="text-sm">{formatDate(employee.hireDate)}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Tenure</p>
                <p className="text-sm">{calculateTenure(employee.hireDate)}</p>
              </div>
            </div>
            {employee.manager && (
              <div>
                <p className="text-sm font-medium text-muted-foreground">Manager</p>
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{employee.manager.firstName} {employee.manager.lastName}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Work Schedule Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Clock className="h-5 w-5" />
              Work Schedule
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Job Type</p>
                <p className="text-sm">{employee.jobType || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Working Hours</p>
                <p className="text-sm">{employee.workingHours ? `${employee.workingHours} hours/week` : 'N/A'}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Salary Information Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <DollarSign className="h-5 w-5" />
              Salary Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Basic Salary</p>
                <p className="text-sm font-semibold">
                  {employee.basicSalary ? formatCurrency(employee.basicSalary) : 'N/A'}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Salary</p>
                <p className="text-sm font-semibold text-green-600">
                  {formatCurrency(calculateTotalSalary())}
                </p>
              </div>
            </div>
            {employee.salaryAllowances && employee.salaryAllowances.length > 0 && (
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-2">Allowances</p>
                <div className="space-y-2">
                  {employee.salaryAllowances.map((allowance) => (
                    <div key={allowance.id} className="flex justify-between items-center text-sm">
                      <span>{allowance.name}</span>
                      <span className="font-medium">{formatCurrency(allowance.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Desktop: Grid layout */}
      <div className="hidden lg:grid lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Basic Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Basic Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center space-x-4">
                <Avatar className="h-20 w-20">
                  <AvatarImage src={employee.avatar || "/placeholder.svg"} />
                  <AvatarFallback className="text-xl">
                    {getInitials(employee.firstName, employee.lastName)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <h3 className="text-2xl font-semibold">
                    {employee.firstName} {employee.lastName}
                  </h3>
                  <p className="text-muted-foreground text-lg">{employee.email}</p>
                  <div className="flex flex-wrap gap-2 mt-3">
                    <Badge className={getRoleBadge(employee.role)}>
                      {employee.role}
                    </Badge>
                    <Badge className={getStatusBadge(employee.isActive)}>
                      {employee.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                    {employee.jobType && (
                      <Badge className={getJobTypeBadge(employee.jobType)}>
                        {employee.jobType}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Contact Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="h-5 w-5" />
                Contact Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-center gap-3">
                  <Mail className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Email</p>
                    <p className="text-sm">{employee.email}</p>
                  </div>
                </div>
                {employee.phone && (
                  <div className="flex items-center gap-3">
                    <Phone className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Phone</p>
                      <p className="text-sm">{employee.phone}</p>
                    </div>
                  </div>
                )}
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-1" />
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Address</p>
                  <p className="text-sm">{getFullAddress()}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Employment Details */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building className="h-5 w-5" />
                Employment Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Position</p>
                  <p className="text-lg">{employee.position || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Department</p>
                  <p className="text-lg">{employee.department?.name || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Hire Date</p>
                  <p className="text-lg">{formatDate(employee.hireDate)}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Tenure</p>
                  <p className="text-lg">{calculateTenure(employee.hireDate)}</p>
                </div>
              </div>
              {employee.manager && (
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Manager</p>
                  <div className="flex items-center gap-2">
                    <Users className="h-5 w-5 text-muted-foreground" />
                    <span className="text-lg">{employee.manager.firstName} {employee.manager.lastName}</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Work Schedule */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Work Schedule
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Job Type</p>
                  <p className="text-lg">{employee.jobType || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Working Hours</p>
                  <p className="text-lg">{employee.workingHours ? `${employee.workingHours} hours/week` : 'N/A'}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Salary Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                Salary Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Basic Salary</p>
                  <p className="text-2xl font-bold">
                    {employee.basicSalary ? formatCurrency(employee.basicSalary) : 'N/A'}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Total Salary</p>
                  <p className="text-2xl font-bold text-green-600">
                    {formatCurrency(calculateTotalSalary())}
                  </p>
                </div>
              </div>
              
              {employee.salaryAllowances && employee.salaryAllowances.length > 0 && (
                <div>
                  <p className="text-sm font-medium text-muted-foreground mb-4">Allowances</p>
                  <div className="space-y-3">
                    {employee.salaryAllowances.map((allowance) => (
                      <div key={allowance.id} className="flex justify-between items-center p-3 bg-muted/50 rounded-lg">
                        <span className="font-medium">{allowance.name}</span>
                        <span className="font-bold text-green-600">{formatCurrency(allowance.amount)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Quick Stats */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Stats</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Employee ID</span>
                <span className="font-mono text-sm">{employee.id.slice(0, 8)}...</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Status</span>
                <Badge className={getStatusBadge(employee.isActive)}>
                  {employee.isActive ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Role</span>
                <Badge className={getRoleBadge(employee.role)}>
                  {employee.role}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Tenure</span>
                <span className="text-sm">{calculateTenure(employee.hireDate)}</span>
              </div>
            </CardContent>
          </Card>

          {/* Important Dates */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Important Dates
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Hire Date</p>
                <p className="text-sm">{formatDate(employee.hireDate)}</p>
              </div>
              {employee.dateOfBirth && (
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Date of Birth</p>
                  <p className="text-sm">{formatDate(employee.dateOfBirth)}</p>
                </div>
              )}
              <div>
                <p className="text-sm font-medium text-muted-foreground">Created</p>
                <p className="text-sm">{formatDate(employee.createdAt)}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Last Updated</p>
                <p className="text-sm">{formatDate(employee.updatedAt)}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}