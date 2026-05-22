"use client"

import { useState, useEffect, useMemo } from "react"
import { useParams, useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Separator } from "@/components/ui/separator"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Combobox } from "@/components/ui/combobox"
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
  TrendingUp,
  RefreshCw,
  Plus,
  History,
  ShieldAlert,
  UserX,
} from "lucide-react"
import Link from "next/link"
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb"
import { useUser } from "@/lib/stores/auth-store"
import { useEmployeesRollup, deriveEmployeeOrgStats, useEmployee, useDeleteEmployee, useUpdateEmployee, useEmployeeDepartments, useEmployeePositionsByDepartment, useEmployeeManagers } from "@/lib/hooks/use-employees"
import { toast } from "sonner"
import { BrandSpinner } from "@/components/ui/brand-spinner"
import { apiClient } from "@/lib/api"
import { z } from "zod"
import {
  LIMITS,
  requiredText,
  requiredLongText,
  optionalText,
  optionalLongText,
  emailField,
  validateForm,
} from "@/lib/validation/limits"

const employeeEditSchema = z.object({
  firstName: requiredText("First name", LIMITS.NAME),
  lastName: requiredText("Last name", LIMITS.NAME),
  email: emailField(),
  phone: z
    .string()
    .trim()
    .max(LIMITS.PHONE, `Phone must be at most ${LIMITS.PHONE} characters`)
    .optional()
    .or(z.literal("")),
  dateOfBirth: optionalText("Date of birth", LIMITS.TINY),
  role: requiredText("Role", LIMITS.TINY),
  departmentId: requiredText("Department", LIMITS.SHORT),
  positionId: optionalText("Position", LIMITS.SHORT),
  managerId: optionalText("Manager", LIMITS.SHORT),
  hireDate: requiredText("Hire date", LIMITS.TINY),
  jobType: requiredText("Job type", LIMITS.TINY),
  employmentType: requiredText("Employment type", LIMITS.TINY),
  workingHours: z.coerce
    .number({ invalid_type_error: "Working hours must be a number" })
    .min(1, "Working hours must be greater than 0")
    .max(168, "Working hours must be at most 168"),
  address: optionalLongText("Address", LIMITS.MEDIUM),
  city: optionalText("City", LIMITS.SHORT),
  country: optionalText("Country", LIMITS.SHORT),
  basicSalary: z.coerce
    .number({ invalid_type_error: "Basic salary must be a number" })
    .min(0, "Basic salary cannot be negative")
    .max(LIMITS.MONEY_MAX, "Basic salary is too large"),
  allowances: z
    .array(
      z.object({
        id: z.string().optional(),
        name: requiredText("Allowance name", LIMITS.NAME),
        amount: z.coerce
          .number({ invalid_type_error: "Allowance amount must be a number" })
          .min(0, "Allowance amount cannot be negative")
          .max(LIMITS.MONEY_MAX, "Allowance amount is too large"),
      }).passthrough(),
    )
    .max(50, "At most 50 allowances are allowed")
    .optional(),
  notes: optionalLongText("Notes", LIMITS.LONG),
  isActive: z.boolean().optional(),
})

const salaryRevisionSchema = z.object({
  newSalary: z.coerce
    .number({ invalid_type_error: "New salary must be a number" })
    .gt(0, "New salary is required and must be greater than 0")
    .max(LIMITS.MONEY_MAX, "New salary is too large"),
  effectiveDate: requiredText("Effective date", LIMITS.TINY),
  reason: optionalLongText("Reason", LIMITS.LONG),
})

const disciplinarySchema = z.object({
  type: requiredText("Type", LIMITS.TINY),
  description: requiredLongText("Description", LIMITS.LONG),
  actionDate: requiredText("Action date", LIMITS.TINY),
  notes: optionalLongText("Notes", LIMITS.LONG),
})

const offboardingSchema = z.object({
  reason: requiredText("Reason", LIMITS.SHORT),
  lastWorkingDate: requiredText("Last working date", LIMITS.TINY),
  notes: optionalLongText("Notes", LIMITS.LONG),
})

export default function EmployeeProfilePage() {
  const params = useParams()
  const router = useRouter()
  const currentUser = useUser()
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [formData, setFormData] = useState<any>({})
  const [errors, setErrors] = useState<Record<string, string | undefined>>({})

  const isAdminOrHR = currentUser?.role === "ADMIN" || currentUser?.role === "HR"
  const [salaryRevisions, setSalaryRevisions] = useState<any[]>([])
  const [salaryHistoryLoading, setSalaryHistoryLoading] = useState(false)
  const [showSalaryDialog, setShowSalaryDialog] = useState(false)
  const [salaryForm, setSalaryForm] = useState({
    previousSalary: "",
    newSalary: "",
    effectiveDate: "",
    reason: "",
  })
  const [salarySubmitting, setSalarySubmitting] = useState(false)

  const [disciplinaryActions, setDisciplinaryActions] = useState<any[]>([])
  const [disciplinaryLoading, setDisciplinaryLoading] = useState(false)
  const [showDisciplinaryDialog, setShowDisciplinaryDialog] = useState(false)
  const [disciplinaryForm, setDisciplinaryForm] = useState({
    type: "",
    description: "",
    actionDate: "",
    notes: "",
  })
  const [disciplinarySubmitting, setDisciplinarySubmitting] = useState(false)

  const [showOffboardingDialog, setShowOffboardingDialog] = useState(false)
  const [offboardingForm, setOffboardingForm] = useState({ reason: "", lastWorkingDate: "", notes: "" })
  const [offboardingSubmitting, setOffboardingSubmitting] = useState(false)

  const employeeId = params.id as string

  // React Query hooks
  const { data: employee, isLoading, error } = useEmployee(employeeId)
  const deleteEmployeeMutation = useDeleteEmployee()
  const updateEmployeeMutation = useUpdateEmployee()
  const rollupQuery = useEmployeesRollup()
  const rollupStats = useMemo(
    () => (rollupQuery.data ? deriveEmployeeOrgStats(rollupQuery.data) : null),
    [rollupQuery.data],
  )
  const adminRollupUnresolved =
    employee?.role === 'ADMIN' &&
    (rollupQuery.isLoading || rollupQuery.isError)
  const isLastAdmin =
    employee?.role === 'ADMIN' &&
    rollupStats !== null &&
    rollupStats.activeAdminCount <= 1
  const { data: departments = [] } = useEmployeeDepartments()
  const { data: positions = [], isLoading: positionsLoading } = useEmployeePositionsByDepartment(formData.departmentId)
  const { data: managers = [] } = useEmployeeManagers()

  const loadSalaryRevisions = async (id: string) => {
    setSalaryHistoryLoading(true)
    try {
      const res = await apiClient.getSalaryRevisions(id)
      if (res.success) setSalaryRevisions(res.data ?? [])
    } catch {
      // silently ignore
    } finally {
      setSalaryHistoryLoading(false)
    }
  }

  const loadDisciplinaryActions = async (id: string) => {
    setDisciplinaryLoading(true)
    try {
      const res = await apiClient.getDisciplinaryActions({ userId: id })
      if (res.success) setDisciplinaryActions(res.data ?? [])
    } catch {
      // silently ignore
    } finally {
      setDisciplinaryLoading(false)
    }
  }

  useEffect(() => {
    if (employeeId) loadSalaryRevisions(employeeId)
  }, [employeeId])

  useEffect(() => {
    if (employeeId && isAdminOrHR) loadDisciplinaryActions(employeeId)
  }, [employeeId, isAdminOrHR])

  const handleSalaryRevisionSubmit = async () => {
    const check = validateForm(salaryRevisionSchema, salaryForm)
    if (!check.success) {
      toast.error(check.firstError ?? "Please fix the salary revision fields")
      return
    }
    setSalarySubmitting(true)
    try {
      const res = await apiClient.createSalaryRevision({
        userId: employeeId,
        previousSalary: Number(salaryForm.previousSalary) || 0,
        newSalary: Number(salaryForm.newSalary),
        effectiveDate: salaryForm.effectiveDate,
        reason: salaryForm.reason || undefined,
      })
      if (res.success) {
        toast.success("Salary revision recorded")
        setShowSalaryDialog(false)
        setSalaryForm({ previousSalary: "", newSalary: "", effectiveDate: "", reason: "" })
        loadSalaryRevisions(employeeId)
      } else {
        toast.error(res.message ?? "Failed to record revision")
      }
    } catch (e: any) {
      toast.error(e.message ?? "Failed to record revision")
    } finally {
      setSalarySubmitting(false)
    }
  }

  // Calculate total salary based on basic salary and allowances
  const calculateTotalSalary = (basicSalary: number, allowances: Array<{ name: string; amount: number }>) => {
    const basic = Number(basicSalary) || 0
    const allowancesTotal = allowances?.reduce((sum, allowance) => sum + (Number(allowance.amount) || 0), 0) || 0
    return basic + allowancesTotal
  }

  // Initialize form data when employee loads
  useEffect(() => {
    if (employee) {
      
      // Format date for HTML date input (YYYY-MM-DD)
      const formatDateForInput = (dateString: string | null | undefined) => {
        if (!dateString) return ''
        const date = new Date(dateString)
        return date.toISOString().split('T')[0]
      }

      const allowances = (employee.salaryAllowances || employee.allowances || []).map((allowance: any) => ({
        ...allowance,
        amount: Number(allowance.amount) || 0
      }))
      const basicSalary = Number(employee.basicSalary) || 0
      const calculatedSalary = calculateTotalSalary(basicSalary, allowances)

      setFormData({
        firstName: employee.firstName || '',
        lastName: employee.lastName || '',
        email: employee.email || '',
        phone: employee.phone || '',
        dateOfBirth: formatDateForInput(employee.dateOfBirth),
        role: employee.role || 'EMPLOYEE',
        departmentId: employee.departmentId || '',
        positionId: employee.position?.id || employee.positionId || '', // Use position relationship ID or fallback to positionId
        managerId: employee.manager?.id || 'none',
        hireDate: formatDateForInput(employee.hireDate),
        jobType: employee.jobType || 'ONSITE',
        employmentType: (employee as any).employmentType || 'FULL_TIME',
        workingHours: employee.workingHours || 40,
        address: employee.address || '',
        city: employee.city || '',
        country: employee.country || '',
        basicSalary: basicSalary,
        salary: calculatedSalary,
        allowances: allowances,
        notes: employee.notes || '',
        isActive: employee.isActive !== undefined ? employee.isActive : true
      })
    }
  }, [employee])

  // Handle form input changes
  const handleInputChange = (field: string, value: any) => {
    setFormData((prev: any) => {
      const newData = { ...prev, [field]: value }
      
      // Auto-calculate total salary when basic salary changes
      if (field === 'basicSalary') {
        newData.salary = calculateTotalSalary(Number(value) || 0, newData.allowances || [])
      }
      
      return newData
    })
    
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors((prev: Record<string, string | undefined>) => ({ ...prev, [field]: undefined }))
    }
  }

  // Handle allowance changes
  const handleAllowanceChange = (index: number, field: 'name' | 'amount', value: string | number) => {
    const newAllowances = [...formData.allowances]
    newAllowances[index] = { ...newAllowances[index], [field]: value }
    setFormData((prev: any) => ({ 
      ...prev, 
      allowances: newAllowances,
      salary: calculateTotalSalary(Number(prev.basicSalary) || 0, newAllowances)
    }))
  }

  // Add new allowance
  const addAllowance = () => {
    setFormData((prev: any) => ({
      ...prev,
      allowances: [...prev.allowances, { name: "", amount: 0 }]
    }))
  }

  // Remove allowance
  const removeAllowance = (index: number) => {
    const newAllowances = formData.allowances.filter((_: any, i: number) => i !== index)
    setFormData((prev: any) => ({
      ...prev,
      allowances: newAllowances,
      salary: calculateTotalSalary(Number(prev.basicSalary) || 0, newAllowances)
    }))
  }

  // Handle form submission
  const handleSubmit = async () => {
    if (!employee) return

    const { success, errors: fieldErrors, firstError } = validateForm(employeeEditSchema, formData)
    if (!success) {
      setErrors(fieldErrors)
      toast.error(firstError ?? "Please fix the highlighted fields")
      return
    }
    setErrors({})

    try {
      // Filter out undefined values to avoid validation issues
      const updateData: any = {}
      
      if (formData.firstName !== undefined) updateData.firstName = formData.firstName
      if (formData.lastName !== undefined) updateData.lastName = formData.lastName
      if (formData.email !== undefined) updateData.email = formData.email
      if (formData.phone !== undefined) updateData.phone = formData.phone
      if (formData.dateOfBirth !== undefined) updateData.dateOfBirth = formData.dateOfBirth
      if (formData.role !== undefined) updateData.role = formData.role
      if (formData.departmentId !== undefined && formData.departmentId !== '') updateData.departmentId = formData.departmentId
      if (formData.positionId !== undefined && formData.positionId !== '') updateData.positionId = formData.positionId
      if (formData.managerId !== undefined && formData.managerId !== 'none' && formData.managerId !== '') updateData.managerId = formData.managerId
      if (formData.hireDate !== undefined) updateData.hireDate = formData.hireDate
      if (formData.jobType !== undefined) updateData.jobType = formData.jobType
      if (formData.employmentType !== undefined) updateData.employmentType = formData.employmentType
      if (formData.workingHours !== undefined) updateData.workingHours = formData.workingHours
      if (formData.address !== undefined) updateData.address = formData.address
      if (formData.city !== undefined) updateData.city = formData.city
      if (formData.country !== undefined) updateData.country = formData.country
      if (formData.basicSalary !== undefined) updateData.basicSalary = formData.basicSalary
      if (formData.salary !== undefined) updateData.salary = formData.salary
      if (formData.allowances !== undefined) updateData.allowances = formData.allowances
      if (formData.notes !== undefined) updateData.notes = formData.notes
      if (formData.isActive !== undefined) updateData.isActive = formData.isActive

      await updateEmployeeMutation.mutateAsync({ id: employee.id, updates: updateData })
      setIsEditing(false)
    } catch (error) {
      // Error is handled by the mutation
    }
  }

  // Handle cancel edit
  const handleCancelEdit = () => {
    if (employee) {
      // Format date for HTML date input (YYYY-MM-DD)
      const formatDateForInput = (dateString: string | null | undefined) => {
        if (!dateString) return ''
        const date = new Date(dateString)
        return date.toISOString().split('T')[0]
      }

      const allowances = (employee.salaryAllowances || employee.allowances || []).map((allowance: any) => ({
        ...allowance,
        amount: Number(allowance.amount) || 0
      }))
      const basicSalary = Number(employee.basicSalary) || 0
      const calculatedSalary = calculateTotalSalary(basicSalary, allowances)

      setFormData({
        firstName: employee.firstName || '',
        lastName: employee.lastName || '',
        email: employee.email || '',
        phone: employee.phone || '',
        dateOfBirth: formatDateForInput(employee.dateOfBirth),
        role: employee.role || 'EMPLOYEE',
        departmentId: employee.departmentId || '',
        positionId: employee.position?.id || employee.positionId || '', // Use position relationship ID or fallback to positionId
        managerId: employee.manager?.id || 'none',
        hireDate: formatDateForInput(employee.hireDate),
        jobType: employee.jobType || 'ONSITE',
        employmentType: (employee as any).employmentType || 'FULL_TIME',
        workingHours: employee.workingHours || 40,
        address: employee.address || '',
        city: employee.city || '',
        country: employee.country || '',
        basicSalary: basicSalary,
        salary: calculatedSalary,
        allowances: allowances,
        notes: employee.notes || '',
        isActive: employee.isActive !== undefined ? employee.isActive : true
      })
    }
    setErrors({})
    setIsEditing(false)
  }

  // Handle employee deletion
  const handleDeleteEmployee = async () => {
    if (!employee) return
    
    try {
      await deleteEmployeeMutation.mutateAsync(employee.id)
      toast.success('Employee deleted successfully!')
      router.push('/employees')
    } catch (error) {
      // Error is handled by the mutation
    }
  }

  // Get role badge color
  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'ADMIN': return 'bg-red-100 text-red-800'
      case 'MANAGER': return 'bg-blue-100 text-blue-800'
      case 'HR': return 'bg-green-100 text-green-800'
      case 'EMPLOYEE': return 'bg-gray-100 text-gray-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  // Get status badge color
  const getStatusBadgeColor = (isActive: boolean) => {
    return isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
  }

  const employmentLabels: Record<string, string> = {
    FULL_TIME: 'Full-time',
    PART_TIME: 'Part-time',
    CONTRACTOR: 'Contractor',
    INTERN: 'Intern',
  }

  function EmploymentTypeBadge({ type }: { type?: string | null }) {
    const t = type ?? 'FULL_TIME'
    const label = employmentLabels[t] ?? t.replace(/_/g, ' ')
    const cls =
      t === 'CONTRACTOR'
        ? 'border-amber-600/60 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100 dark:border-amber-500/50'
        : t === 'INTERN'
          ? 'border-violet-500/40 bg-violet-50 text-violet-900 dark:bg-violet-950/40 dark:text-violet-100'
          : 'border-border text-muted-foreground'
    return (
      <Badge variant="outline" className={`text-xs font-medium ${cls}`}>
        {label}
      </Badge>
    )
  }

  // Format date
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  }

  // Format date with time for system information
  const formatDateTime = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  // Calculate tenure
  const calculateTenure = (hireDate: string) => {
    const hire = new Date(hireDate)
    const now = new Date()
    const diffTime = Math.abs(now.getTime() - hire.getTime())
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    const years = Math.floor(diffDays / 365)
    const months = Math.floor((diffDays % 365) / 30)
    
    if (years > 0) {
      return `${years} year${years > 1 ? 's' : ''} ${months > 0 ? `and ${months} month${months > 1 ? 's' : ''}` : ''}`
    } else if (months > 0) {
      return `${months} month${months > 1 ? 's' : ''}`
    } else {
      return `${diffDays} day${diffDays > 1 ? 's' : ''}`
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <BrandSpinner />
          <p className="text-muted-foreground">Loading employee details...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="text-red-500 text-lg">Failed to load employee</div>
          <p className="text-muted-foreground">{error.message}</p>
          <div className="flex gap-2 justify-center">
            <Button variant="outline" onClick={() => router.push('/employees')}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Employees
            </Button>
          </div>
        </div>
      </div>
    )
  }

  if (!employee) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <User className="h-12 w-12 text-muted-foreground mx-auto" />
          <div className="text-lg font-semibold">Employee not found</div>
          <p className="text-muted-foreground">The employee you're looking for doesn't exist.</p>
          <Button variant="outline" onClick={() => router.push('/employees')}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Employees
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild><Link href="/employees">Employees</Link></BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{employee.firstName} {employee.lastName}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center space-x-4">
          <Button variant="outline" size="sm" onClick={() => router.push('/employees')}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold break-words">{employee.firstName} {employee.lastName}</h1>
            <p className="text-muted-foreground break-words">{employee.position?.title || employee.role || 'No position specified'}</p>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          {!isEditing ? (
            <Button variant="outline" onClick={() => setIsEditing(true)}>
              <Edit className="mr-2 h-4 w-4" />
              Edit
            </Button>
          ) : (
            <div className="flex space-x-2">
              <Button onClick={handleSubmit} disabled={updateEmployeeMutation.isPending}>
                {updateEmployeeMutation.isPending ? (
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Edit className="mr-2 h-4 w-4" />
                )}
                Save
              </Button>
              <Button variant="outline" onClick={handleCancelEdit}>
                Cancel
              </Button>
            </div>
          )}
          <Button
            variant="destructive"
            onClick={() => setShowDeleteModal(true)}
            disabled={deleteEmployeeMutation.isPending || adminRollupUnresolved || isLastAdmin}
            title={
              rollupQuery.isLoading && employee?.role === 'ADMIN'
                ? 'Checking admin count…'
                : rollupQuery.isError && employee?.role === 'ADMIN'
                  ? 'Could not verify admin count'
                  : isLastAdmin
                    ? 'Cannot delete the last admin'
                    : undefined
            }
          >
            {deleteEmployeeMutation.isPending ? (
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="mr-2 h-4 w-4" />
            )}
            Delete
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Employee Info */}
        <div className="lg:col-span-1 space-y-6">
          {/* Profile Card */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-col items-center space-y-4">
                <Avatar className="h-24 w-24">
                  <AvatarImage src={employee.avatar} alt={`${employee.firstName} ${employee.lastName} avatar`} />
                  <AvatarFallback className="text-lg">
                    {employee.firstName[0]}{employee.lastName[0]}
                  </AvatarFallback>
                </Avatar>
                <div className="text-center w-full px-2">
                  <h3 className="text-xl font-semibold break-words leading-tight">{employee.firstName} {employee.lastName}</h3>
                  <p className="text-muted-foreground break-words leading-tight">{employee.position?.title || employee.role || 'No position'}</p>
                  <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
                    <Badge className={getRoleBadgeColor(employee.role)}>
                      {employee.role}
                    </Badge>
                    <EmploymentTypeBadge type={(employee as { employmentType?: string }).employmentType} />
                    <Badge className={getStatusBadgeColor(employee.isActive)}>
                      {employee.isActive ? 'Active' : 'Inactive'}
                    </Badge>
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
              <div className="flex items-center space-x-3">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">{employee.email}</span>
              </div>
              {employee.phone && (
                <div className="flex items-center space-x-3">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{employee.phone}</span>
                </div>
              )}
              {employee.address && (
                <div className="flex items-center space-x-3">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{employee.address}</span>
                </div>
              )}
              {employee.city && employee.country && (
                <div className="flex items-center space-x-3">
                  <Globe className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{employee.city}, {employee.country}</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Work Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Briefcase className="h-5 w-5" />
                Work Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center space-x-3">
                <Building className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">{employee.department?.name || 'No department'}</span>
              </div>
              {employee.manager && (
                <div className="flex items-center space-x-3">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">
                    {employee.manager.firstName} {employee.manager.lastName}
                  </span>
                </div>
              )}
              <div className="flex items-center space-x-3">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">Hired {formatDate(employee.hireDate)}</span>
              </div>
              <div className="flex items-center space-x-3">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">Tenure: {calculateTenure(employee.hireDate)}</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Personal Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Personal Information
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!isEditing ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">First Name</label>
                    <p className="text-sm">{employee.firstName}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Last Name</label>
                    <p className="text-sm">{employee.lastName}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Email</label>
                    <p className="text-sm">{employee.email}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Phone</label>
                    <p className="text-sm">{employee.phone || 'Not provided'}</p>
                  </div>
                  {employee.dateOfBirth && (
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">Date of Birth</label>
                      <p className="text-sm">{formatDate(employee.dateOfBirth)}</p>
                    </div>
                  )}
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Role</label>
                    <p className="text-sm">
                      <Badge className={getRoleBadgeColor(employee.role)}>
                        {employee.role}
                      </Badge>
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Employment</label>
                    <p className="text-sm">
                      <EmploymentTypeBadge type={(employee as { employmentType?: string }).employmentType} />
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="firstName">First Name *</Label>
                      <Input
                        id="firstName"
                        value={formData.firstName}
                        onChange={(e) => handleInputChange('firstName', e.target.value)}
                        className={errors.firstName ? 'border-red-500' : ''}
                      />
                      {errors.firstName && <p className="text-sm text-red-500">{errors.firstName}</p>}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lastName">Last Name *</Label>
                      <Input
                        id="lastName"
                        value={formData.lastName}
                        onChange={(e) => handleInputChange('lastName', e.target.value)}
                        className={errors.lastName ? 'border-red-500' : ''}
                      />
                      {errors.lastName && <p className="text-sm text-red-500">{errors.lastName}</p>}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email *</Label>
                      <Input
                        id="email"
                        type="email"
                        value={formData.email}
                        onChange={(e) => handleInputChange('email', e.target.value)}
                        className={errors.email ? 'border-red-500' : ''}
                      />
                      {errors.email && <p className="text-sm text-red-500">{errors.email}</p>}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone</Label>
                      <Input
                        id="phone"
                        value={formData.phone}
                        onChange={(e) => handleInputChange('phone', e.target.value)}
                        className={errors.phone ? 'border-red-500' : ''}
                      />
                      {errors.phone && <p className="text-sm text-red-500">{errors.phone}</p>}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="dateOfBirth">Date of Birth</Label>
                      <Input
                        id="dateOfBirth"
                        type="date"
                        value={formData.dateOfBirth}
                        onChange={(e) => handleInputChange('dateOfBirth', e.target.value)}
                        className={errors.dateOfBirth ? 'border-red-500' : ''}
                      />
                      {errors.dateOfBirth && <p className="text-sm text-red-500">{errors.dateOfBirth}</p>}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="role">Role *</Label>
                      <Select value={formData.role} onValueChange={(value) => handleInputChange('role', value)}>
                        <SelectTrigger className={errors.role ? 'border-red-500' : ''}>
                          <SelectValue placeholder="Select role" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="EMPLOYEE">Employee</SelectItem>
                          <SelectItem value="MANAGER">Manager</SelectItem>
                          <SelectItem value="HR">HR</SelectItem>
                          <SelectItem value="ADMIN">Admin</SelectItem>
                        </SelectContent>
                      </Select>
                      {errors.role && <p className="text-sm text-red-500">{errors.role}</p>}
                    </div>
                  </div>

                  {/* Address Section */}
                  <div className="space-y-4 pt-4 border-t">
                    <h3 className="text-lg font-semibold flex items-center">
                      <MapPin className="mr-2 h-5 w-5" />
                      Address Information
                    </h3>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="address">Address</Label>
                        <Textarea
                          id="address"
                          value={formData.address}
                          onChange={(e) => handleInputChange('address', e.target.value)}
                          className={errors.address ? 'border-red-500' : ''}
                          placeholder="Enter full address"
                        />
                        {errors.address && <p className="text-sm text-red-500">{errors.address}</p>}
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="city">City</Label>
                          <Input
                            id="city"
                            value={formData.city}
                            onChange={(e) => handleInputChange('city', e.target.value)}
                            className={errors.city ? 'border-red-500' : ''}
                            placeholder="Enter city"
                          />
                          {errors.city && <p className="text-sm text-red-500">{errors.city}</p>}
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="country">Country</Label>
                          <Input
                            id="country"
                            value={formData.country}
                            onChange={(e) => handleInputChange('country', e.target.value)}
                            className={errors.country ? 'border-red-500' : ''}
                            placeholder="Enter country"
                          />
                          {errors.country && <p className="text-sm text-red-500">{errors.country}</p>}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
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
            <CardContent>
              {!isEditing ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Position</label>
                    <p className="text-sm">{employee.position?.title || employee.role || 'Not specified'}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Department</label>
                    <p className="text-sm">{employee.department?.name || 'Not assigned'}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Manager</label>
                    <p className="text-sm">
                      {employee.manager ? `${employee.manager.firstName} ${employee.manager.lastName}` : 'Not assigned'}
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Hire Date</label>
                    <p className="text-sm">{formatDate(employee.hireDate)}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Status</label>
                    <p className="text-sm">
                      <Badge className={getStatusBadgeColor(employee.isActive)}>
                        {employee.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Tenure</label>
                    <p className="text-sm">{calculateTenure(employee.hireDate)}</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="departmentId">Department *</Label>
                      <Select value={formData.departmentId} onValueChange={(value) => handleInputChange('departmentId', value)}>
                        <SelectTrigger className={errors.departmentId ? 'border-red-500' : ''}>
                          <SelectValue placeholder="Select department" />
                        </SelectTrigger>
                        <SelectContent>
                          {departments.map((dept) => (
                            <SelectItem key={dept.id} value={dept.id}>
                              {dept.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {errors.departmentId && <p className="text-sm text-red-500">{errors.departmentId}</p>}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="positionId">Position</Label>
                      <Combobox
                        options={positions.map((position) => ({
                          value: position.id,
                          label: position.title,
                          description: position.description || undefined,
                        }))}
                        value={formData.positionId}
                        onValueChange={(value) => handleInputChange('positionId', value)}
                        placeholder={positionsLoading ? "Loading positions..." : "Select a position..."}
                        searchPlaceholder="Search positions..."
                        emptyText="No positions found for this department."
                        disabled={!formData.departmentId || positionsLoading}
                      />
                      {!formData.departmentId && (
                        <p className="text-sm text-muted-foreground">
                          Please select a department first to see available positions.
                        </p>
                      )}
                      {positionsLoading && (
                        <p className="text-sm text-blue-600 flex items-center gap-1">
                          <RefreshCw className="h-3 w-3 animate-spin" />
                          Loading positions...
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="managerId">Manager</Label>
                      <Select value={formData.managerId} onValueChange={(value) => handleInputChange('managerId', value)}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select manager" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No manager</SelectItem>
                          {managers.map((manager) => (
                            <SelectItem key={manager.id} value={manager.id}>
                              {manager.firstName} {manager.lastName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="hireDate">Hire Date *</Label>
                      <Input
                        id="hireDate"
                        type="date"
                        value={formData.hireDate}
                        onChange={(e) => handleInputChange('hireDate', e.target.value)}
                        className={errors.hireDate ? 'border-red-500' : ''}
                      />
                      {errors.hireDate && <p className="text-sm text-red-500">{errors.hireDate}</p>}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="employmentType">Employment type *</Label>
                      <Select value={formData.employmentType || 'FULL_TIME'} onValueChange={(value) => handleInputChange('employmentType', value)}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="FULL_TIME">Full-time employee</SelectItem>
                          <SelectItem value="PART_TIME">Part-time employee</SelectItem>
                          <SelectItem value="CONTRACTOR">Contractor (excluded from standard payroll)</SelectItem>
                          <SelectItem value="INTERN">Intern</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="jobType">Job Type *</Label>
                      <Select value={formData.jobType} onValueChange={(value) => handleInputChange('jobType', value)}>
                        <SelectTrigger className={errors.jobType ? 'border-red-500' : ''}>
                          <SelectValue placeholder="Select job type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ONSITE">Onsite</SelectItem>
                          <SelectItem value="REMOTE">Remote</SelectItem>
                          <SelectItem value="HYBRID">Hybrid</SelectItem>
                        </SelectContent>
                      </Select>
                      {errors.jobType && <p className="text-sm text-red-500">{errors.jobType}</p>}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="workingHours">Working Hours *</Label>
                      <Input
                        id="workingHours"
                        type="number"
                        min="1"
                        max="80"
                        value={formData.workingHours || ''}
                        onChange={(e) => handleInputChange('workingHours', parseInt(e.target.value) || 0)}
                        className={errors.workingHours ? 'border-red-500' : ''}
                        placeholder="Enter working hours per week"
                      />
                      {errors.workingHours && <p className="text-sm text-red-500">{errors.workingHours}</p>}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="isActive">Employee Status</Label>
                      <div className="flex items-center space-x-2">
                        <Switch
                          id="isActive"
                          checked={formData.isActive}
                          onCheckedChange={(checked) => handleInputChange('isActive', checked)}
                        />
                        <Label htmlFor="isActive" className="text-sm">
                          {formData.isActive ? 'Active' : 'Inactive'}
                        </Label>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Toggle to activate or deactivate the employee account
                      </p>
                    </div>
                  </div>
                </div>
              )}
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
            <CardContent>
              {!isEditing ? (
                <div className="space-y-4">
                  {/* Basic Salary and Total Salary */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 bg-muted/50 rounded-lg">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-muted-foreground">Basic Salary</span>
                        <span className="text-lg font-semibold">
                          ${employee.basicSalary ? Number(employee.basicSalary).toLocaleString('en-US', { 
                            minimumFractionDigits: 2, 
                            maximumFractionDigits: 2 
                          }) : '0.00'}
                        </span>
                      </div>
                    </div>
                    <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-muted-foreground">Total Salary</span>
                        <span className="text-lg font-semibold text-green-600">
                          ${employee.salary ? Number(employee.salary).toLocaleString('en-US', { 
                            minimumFractionDigits: 2, 
                            maximumFractionDigits: 2 
                          }) : '0.00'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Working Hours and Job Type */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">Employment</label>
                      <p className="text-sm capitalize">{((employee as any).employmentType || 'FULL_TIME').toLowerCase().replace(/_/g, ' ')}</p>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">Working Hours</label>
                      <p className="text-sm">{employee.workingHours || 0} hours/week</p>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">Job Type</label>
                      <p className="text-sm capitalize">{employee.jobType?.toLowerCase() || 'Not specified'}</p>
                    </div>
                  </div>

                  {/* Allowances */}
                  {((employee as any).salaryAllowances || (employee as any).allowances) && ((employee as any).salaryAllowances || (employee as any).allowances).length > 0 && (
                    <div>
                      <label className="text-sm font-medium text-muted-foreground mb-3 block">Allowances</label>
                      <div className="space-y-2">
                        {((employee as any).salaryAllowances || (employee as any).allowances).map((allowance: any, index: number) => (
                          <div key={index} className="flex justify-between items-center py-2 px-3 bg-muted/30 rounded-lg">
                            <span className="text-sm">{allowance.name}</span>
                            <span className="text-sm font-medium">
                              ${Number(allowance.amount).toLocaleString('en-US', { 
                                minimumFractionDigits: 2, 
                                maximumFractionDigits: 2 
                              })}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Salary Breakdown */}
                  {((employee as any).salaryAllowances || (employee as any).allowances) && ((employee as any).salaryAllowances || (employee as any).allowances).length > 0 && (
                    <div className="pt-4 border-t">
                      <div className="text-xs text-muted-foreground">
                        <div className="flex justify-between">
                          <span>Basic: ${employee.basicSalary ? Number(employee.basicSalary).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}</span>
                          <span>+ Allowances: ${((employee as any).salaryAllowances || (employee as any).allowances).reduce((sum: number, allowance: any) => sum + Number(allowance.amount), 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="basicSalary">Basic Salary *</Label>
                      <Input
                        id="basicSalary"
                        type="number"
                        min="0"
                        step="0.01"
                        value={formData.basicSalary || ''}
                        onChange={(e) => handleInputChange('basicSalary', parseFloat(e.target.value) || 0)}
                        className={errors.basicSalary ? 'border-red-500' : ''}
                        placeholder="Enter basic salary amount"
                      />
                      {errors.basicSalary && <p className="text-sm text-red-500">{errors.basicSalary}</p>}
                    </div>
                    <div className="space-y-2">
                      <Label>Total Salary (Auto-calculated)</Label>
                      <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium text-muted-foreground">Total Salary</span>
                          <span className="text-lg font-semibold text-green-600">
                            ${(formData.salary || 0).toLocaleString('en-US', { 
                              minimumFractionDigits: 2, 
                              maximumFractionDigits: 2 
                            })}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Allowances Section */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <Label className="text-base font-medium">Allowances</Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={addAllowance}
                      >
                        <Plus className="mr-2 h-4 w-4" />
                        Add Allowance
                      </Button>
                    </div>

                    {formData.allowances.length === 0 ? (
                      <div className="text-center py-8 border-2 border-dashed border-muted-foreground/25 rounded-lg">
                        <DollarSign className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                        <p className="text-sm text-muted-foreground">No allowances added yet</p>
                        <p className="text-xs text-muted-foreground">Click "Add Allowance" to add salary components</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {formData.allowances.map((allowance: any, index: number) => (
                          <div key={index} className="flex items-center space-x-2 p-3 border rounded-lg">
                            <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-2">
                              <div>
                                <Input
                                  placeholder="Allowance name (e.g., Housing, Transport)"
                                  value={allowance.name}
                                  onChange={(e) => handleAllowanceChange(index, 'name', e.target.value)}
                                />
                              </div>
                              <div className="flex items-center space-x-2">
                                <Input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  placeholder="Amount"
                                  value={allowance.amount || ''}
                                  onChange={(e) => handleAllowanceChange(index, 'amount', parseFloat(e.target.value) || 0)}
                                />
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => removeAllowance(index)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="notes">Notes</Label>
                    <Textarea
                      id="notes"
                      value={formData.notes}
                      onChange={(e) => handleInputChange('notes', e.target.value)}
                      placeholder="Additional notes about the employee"
                      rows={3}
                    />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* System Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                System Information
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Created</label>
                  <p className="text-sm">
                    {employee.createdAt ? formatDateTime(employee.createdAt) : 'N/A'}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Last Updated</label>
                  <p className="text-sm">
                    {employee.updatedAt ? formatDateTime(employee.updatedAt) : 'N/A'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Salary History */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <History className="h-5 w-5" />
                  Salary History
                </CardTitle>
                {isAdminOrHR && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSalaryForm({
                        previousSalary: employee.basicSalary ? String(employee.basicSalary) : "",
                        newSalary: "",
                        effectiveDate: "",
                        reason: "",
                      })
                      setShowSalaryDialog(true)
                    }}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Record Salary Change
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {salaryHistoryLoading ? (
                <div className="flex items-center justify-center py-8">
                  <BrandSpinner />
                </div>
              ) : salaryRevisions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-muted-foreground gap-1">
                  <DollarSign className="h-8 w-8" />
                  <p className="text-sm">No salary revisions recorded</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Effective Date</TableHead>
                      <TableHead>Previous</TableHead>
                      <TableHead>New</TableHead>
                      <TableHead>Change</TableHead>
                      <TableHead>Reason</TableHead>
                      <TableHead>Revised By</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {salaryRevisions.map((rev) => {
                      const diff = Number(rev.newSalary) - Number(rev.previousSalary)
                      const isPositive = diff >= 0
                      return (
                        <TableRow key={rev.id}>
                          <TableCell className="text-sm">{formatDate(rev.effectiveDate)}</TableCell>
                          <TableCell className="text-sm">
                            ${Number(rev.previousSalary).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </TableCell>
                          <TableCell className="text-sm font-medium">
                            ${Number(rev.newSalary).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </TableCell>
                          <TableCell>
                            <span className={`text-sm font-medium ${isPositive ? "text-green-600" : "text-destructive"}`}>
                              {isPositive ? "+" : ""}{diff.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground max-w-[160px] truncate">
                            {rev.reason || "—"}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {rev.revisedBy?.firstName} {rev.revisedBy?.lastName}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
          {/* Disciplinary Actions */}
          {isAdminOrHR && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <ShieldAlert className="h-5 w-5 text-destructive" />
                    Disciplinary Actions
                  </CardTitle>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setDisciplinaryForm({ type: "", description: "", actionDate: "", notes: "" })
                      setShowDisciplinaryDialog(true)
                    }}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Log Action
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {disciplinaryLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <BrandSpinner />
                  </div>
                ) : disciplinaryActions.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-muted-foreground gap-1">
                    <ShieldAlert className="h-8 w-8" />
                    <p className="text-sm">No disciplinary actions on record</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Issued By</TableHead>
                        <TableHead>Description</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {disciplinaryActions.map((action: any) => (
                        <TableRow key={action.id}>
                          <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                            {new Date(action.actionDate).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs">
                              {action.type.replace(/_/g, " ")}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={`text-xs ${action.status === "ACTIVE" ? "border-destructive/30 bg-destructive/10 text-destructive" : action.status === "RESOLVED" ? "border-green-300 bg-green-50 text-green-800" : "text-muted-foreground"}`}
                            >
                              {action.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {action.issuedBy?.firstName} {action.issuedBy?.lastName}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground max-w-[200px] truncate">
                            {action.description}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          )}

          {/* Offboarding */}
          {isAdminOrHR && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <UserX className="h-5 w-5 text-muted-foreground" />
                    Offboarding
                  </CardTitle>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setOffboardingForm({ reason: "", lastWorkingDate: "", notes: "" })
                      setShowOffboardingDialog(true)
                    }}
                  >
                    <UserX className="mr-2 h-4 w-4" />
                    Initiate Offboarding
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  Start the offboarding process for this employee. This will create a checklist and exit interview workflow.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Sheet open={showSalaryDialog} onOpenChange={(open) => { if (!open) setShowSalaryDialog(false) }}>
        <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>Record Salary Change</SheetTitle>
            <SheetDescription>Log a salary revision with effective date and optional reason.</SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label>Previous Salary</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={salaryForm.previousSalary}
                  onChange={(e) => setSalaryForm((p) => ({ ...p, previousSalary: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>New Salary *</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={salaryForm.newSalary}
                  onChange={(e) => setSalaryForm((p) => ({ ...p, newSalary: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Effective Date *</Label>
                <Input
                  type="date"
                  value={salaryForm.effectiveDate}
                  onChange={(e) => setSalaryForm((p) => ({ ...p, effectiveDate: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Reason</Label>
                <Input
                  placeholder="e.g. Annual review, promotion..."
                  value={salaryForm.reason}
                  onChange={(e) => setSalaryForm((p) => ({ ...p, reason: e.target.value }))}
                />
              </div>
            </div>
            <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
              <Button variant="outline" className="flex-1" onClick={() => setShowSalaryDialog(false)} disabled={salarySubmitting}>
                Cancel
              </Button>
              <Button className="flex-1" onClick={handleSalaryRevisionSubmit} disabled={salarySubmitting}>
                {salarySubmitting ? "Saving…" : "Save"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={showDisciplinaryDialog} onOpenChange={(open) => { if (!open) setShowDisciplinaryDialog(false) }}>
        <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>Log Disciplinary Action</SheetTitle>
            <SheetDescription>Record a disciplinary event for this employee.</SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label>Type *</Label>
                <Select value={disciplinaryForm.type} onValueChange={(v) => setDisciplinaryForm((p) => ({ ...p, type: v }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {[
                      { value: "VERBAL_WARNING", label: "Verbal Warning" },
                      { value: "WRITTEN_WARNING", label: "Written Warning" },
                      { value: "FINAL_WARNING", label: "Final Warning" },
                      { value: "SUSPENSION", label: "Suspension" },
                      { value: "PIP", label: "PIP" },
                      { value: "TERMINATION", label: "Termination" },
                    ].map((t) => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Action Date *</Label>
                <Input
                  type="date"
                  value={disciplinaryForm.actionDate}
                  onChange={(e) => setDisciplinaryForm((p) => ({ ...p, actionDate: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Description *</Label>
                <Textarea
                  rows={3}
                  placeholder="Describe the incident..."
                  value={disciplinaryForm.description}
                  onChange={(e) => setDisciplinaryForm((p) => ({ ...p, description: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Notes (optional)</Label>
                <Textarea
                  rows={2}
                  placeholder="Any additional notes..."
                  value={disciplinaryForm.notes}
                  onChange={(e) => setDisciplinaryForm((p) => ({ ...p, notes: e.target.value }))}
                />
              </div>
            </div>
            <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
              <Button variant="outline" className="flex-1" onClick={() => setShowDisciplinaryDialog(false)} disabled={disciplinarySubmitting}>
                Cancel
              </Button>
              <Button
                className="flex-1"
                disabled={disciplinarySubmitting || !disciplinaryForm.type || !disciplinaryForm.description || !disciplinaryForm.actionDate}
                onClick={async () => {
                  const check = validateForm(disciplinarySchema, disciplinaryForm)
                  if (!check.success) {
                    toast.error(check.firstError ?? "Please fix the disciplinary fields")
                    return
                  }
                  setDisciplinarySubmitting(true)
                  try {
                    const res = await apiClient.createDisciplinaryAction({
                      userId: employeeId,
                      type: disciplinaryForm.type,
                      description: disciplinaryForm.description,
                      actionDate: disciplinaryForm.actionDate,
                      notes: disciplinaryForm.notes || undefined,
                    })
                    if (res.success) {
                      toast.success("Disciplinary action logged")
                      setShowDisciplinaryDialog(false)
                      loadDisciplinaryActions(employeeId)
                    } else {
                      toast.error(res.message ?? "Failed to log action")
                    }
                  } catch (e: any) {
                    toast.error(e.message ?? "Failed to log action")
                  } finally {
                    setDisciplinarySubmitting(false)
                  }
                }}
              >
                {disciplinarySubmitting ? "Logging…" : "Log action"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={showOffboardingDialog} onOpenChange={(v) => { if (!v) setShowOffboardingDialog(false) }}>
        <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>Initiate Offboarding</SheetTitle>
            <SheetDescription>Start the offboarding workflow for this employee.</SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label>Reason *</Label>
                <Select value={offboardingForm.reason} onValueChange={(v) => setOffboardingForm((p) => ({ ...p, reason: v }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select reason" />
                  </SelectTrigger>
                  <SelectContent>
                    {[
                      { value: "RESIGNATION", label: "Resignation" },
                      { value: "TERMINATION", label: "Termination" },
                      { value: "RETIREMENT", label: "Retirement" },
                      { value: "END_OF_CONTRACT", label: "End of Contract" },
                      { value: "OTHER", label: "Other" },
                    ].map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Last Working Date *</Label>
                <Input
                  type="date"
                  value={offboardingForm.lastWorkingDate}
                  onChange={(e) => setOffboardingForm((p) => ({ ...p, lastWorkingDate: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Notes</Label>
                <Textarea
                  rows={3}
                  value={offboardingForm.notes}
                  onChange={(e) => setOffboardingForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Any additional context…"
                />
              </div>
            </div>
            <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
              <Button variant="outline" className="flex-1" onClick={() => setShowOffboardingDialog(false)} disabled={offboardingSubmitting}>
                Cancel
              </Button>
              <Button
                className="flex-1"
                disabled={offboardingSubmitting || !offboardingForm.reason || !offboardingForm.lastWorkingDate}
                onClick={async () => {
                  const check = validateForm(offboardingSchema, offboardingForm)
                  if (!check.success) {
                    toast.error(check.firstError ?? "Please fix the offboarding fields")
                    return
                  }
                  setOffboardingSubmitting(true)
                  try {
                    const r = await apiClient.initiateOffboarding({
                      userId: employeeId,
                      reason: offboardingForm.reason,
                      lastWorkingDate: offboardingForm.lastWorkingDate,
                      notes: offboardingForm.notes || undefined,
                    })
                    if (r.success) {
                      toast.success("Offboarding initiated")
                      setShowOffboardingDialog(false)
                      router.push("/offboarding")
                    } else {
                      toast.error(r.message || "Failed to initiate offboarding")
                    }
                  } catch {
                    toast.error("Failed to initiate offboarding")
                  } finally {
                    setOffboardingSubmitting(false)
                  }
                }}
              >
                {offboardingSubmitting ? "Initiating…" : "Initiate offboarding"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation */}
      <AlertDialog open={showDeleteModal} onOpenChange={(v) => !v && setShowDeleteModal(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Employee?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete {employee.firstName} {employee.lastName}. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteEmployeeMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => { e.preventDefault(); handleDeleteEmployee() }}
              disabled={deleteEmployeeMutation.isPending}
            >
              {deleteEmployeeMutation.isPending ? (
                <><RefreshCw className="mr-2 h-4 w-4 animate-spin" />Deleting...</>
              ) : (
                <><Trash2 className="mr-2 h-4 w-4" />Delete</>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}