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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Progress } from "@/components/ui/progress"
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
  History as HistoryIcon,
  ShieldAlert,
  UserX,
  FileText,
  Save,
  CheckCircle2,
  Upload,
  Download,
  ExternalLink,
} from "lucide-react"
import Link from "next/link"
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb"
import { useUser, useInitialize } from "@/lib/stores/auth-store"
import { useEmployeesRollup, deriveEmployeeOrgStats, useEmployee, useDeleteEmployee, useUpdateEmployee, useEmployeeDepartments, useEmployeePositionsByDepartment, useEmployeeManagers } from "@/lib/hooks/use-employees"
import { toast } from "sonner"
import { DetailPageSkeleton, TableSkeleton } from "@/components/ui/skeletons"
import { apiClient, ApiResponse } from "@/lib/api"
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
import { cn } from "@/lib/utils"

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
  probationEndDate: optionalText("Probation end date", LIMITS.TINY),
  contractEndDate: optionalText("Contract end date", LIMITS.TINY),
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
  emergencyContactName: optionalText("Emergency contact name", LIMITS.NAME),
  emergencyContactPhone: optionalText("Emergency contact phone", LIMITS.PHONE),
  emergencyContactRelation: optionalText("Emergency contact relation", LIMITS.TINY),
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
  const initializeAuth = useInitialize()
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [formData, setFormData] = useState<any>({})
  const [errors, setErrors] = useState<Record<string, string | undefined>>({})
  const [activeTab, setActiveTab] = useState("personal")

  const employeeId = params.id as string
  const isSelf = currentUser?.id === employeeId
  const isAdminOrHR = currentUser?.role === "ADMIN" || currentUser?.role === "HR"
  const canEditSensitive = isAdminOrHR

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

  const [onboardingProcess, setOnboardingProcess] = useState<any>(null)
  const [onboardingLoading, setOnboardingLoading] = useState(false)
  
  const [documents, setDocuments] = useState<any[]>([])
  const [documentsLoading, setDocumentsLoading] = useState(false)
  const [isUploading, setIsUploading] = useState(false)

  // React Query hooks
  const { data: employee, isLoading, error } = useEmployee(employeeId)
  const deleteEmployeeMutation = useDeleteEmployee()
  const updateEmployeeMutation = useUpdateEmployee()
  const rollupQuery = useEmployeesRollup()
  const rollupStats = useMemo(
    () => (rollupQuery.data ? deriveEmployeeOrgStats(rollupQuery.data) : null),
    [rollupQuery.data],
  )
  
  const isLastAdmin =
    employee?.role === 'ADMIN' &&
    rollupStats !== null &&
    rollupStats.activeAdminCount <= 1

  const { data: departments = [] } = useEmployeeDepartments()
  const { data: positions = [], isLoading: positionsLoading } = useEmployeePositionsByDepartment(formData.departmentId)
  const { data: managers = [] } = useEmployeeManagers()

  const timelineItems = useMemo(() => {
    if (!employee) return []
    const items = [
      { date: employee.hireDate, title: "Joined the company", description: `Joined as ${employee.role} in ${employee.department?.name || 'organization'}`, type: "hire" }
    ]
    salaryRevisions.forEach(r => items.push({ 
      date: r.effectiveDate, 
      title: "Salary Revision", 
      description: `Salary updated to $${Number(r.newSalary).toLocaleString()}. Reason: ${r.reason || 'N/A'}`, 
      type: "salary" 
    }))
    disciplinaryActions.forEach(d => items.push({ 
      date: d.actionDate, 
      title: `Employee Record: ${d.type}`, 
      description: d.description, 
      type: "incident" 
    }))
    
    return items.sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  }, [employee, salaryRevisions, disciplinaryActions])

  const loadSalaryRevisions = async (id: string) => {
    if (!isAdminOrHR && !isSelf) return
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
    if (!isAdminOrHR) return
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

  const loadOnboardingStatus = async (id: string) => {
    setOnboardingLoading(true)
    try {
      const res = await apiClient.getOnboardingProcess(id)
      if (res.success) setOnboardingProcess(res.data)
    } catch {
    } finally {
      setOnboardingLoading(false)
    }
  }

  const loadDocuments = async (id: string) => {
    setDocumentsLoading(true)
    try {
      const res = await apiClient.listDocuments(id)
      if (res.success) setDocuments(res.data ?? [])
    } catch {
    } finally {
      setDocumentsLoading(false)
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !employee) return

    setIsUploading(true)
    try {
      const uploadRes = await apiClient.uploadFile(file, { category: 'documents' })
      if (uploadRes.success && uploadRes.data) {
        const docRes = await apiClient.createDocument({
          userId: employee.id,
          title: file.name,
          category: 'other',
          fileUrl: uploadRes.data.url,
          objectKey: (uploadRes.data as any).key || uploadRes.data.objectKey,
          mimeType: file.type,
          sizeBytes: file.size,
        })
        if (docRes.success) {
          toast.success("Document uploaded successfully")
          loadDocuments(employee.id)
        }
      }
    } catch (err) {
      toast.error("Upload failed")
    } finally {
      setIsUploading(false)
    }
  }

  useEffect(() => {
    if (employeeId) {
      loadSalaryRevisions(employeeId)
      loadOnboardingStatus(employeeId)
      loadDocuments(employeeId)
    }
  }, [employeeId])

  useEffect(() => {
    if (employeeId && isAdminOrHR) loadDisciplinaryActions(employeeId)
  }, [employeeId, isAdminOrHR])

  const calculateTotalSalary = (basicSalary: number, allowances: Array<{ name: string; amount: number }>) => {
    const basic = Number(basicSalary) || 0
    const allowancesTotal = allowances?.reduce((sum, allowance) => sum + (Number(allowance.amount) || 0), 0) || 0
    return basic + allowancesTotal
  }

  // Initialize form data
  useEffect(() => {
    if (employee) {
      const formatDateForInput = (dateString: string | null | undefined) => {
        if (!dateString) return ''
        const date = new Date(dateString)
        return date.toISOString().split('T')[0]
      }

      const allowances = (employee.salaryAllowances || (employee as any).allowances || []).map((allowance: any) => ({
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
        positionId: employee.position?.id || (employee as any).positionId || '',
        managerId: employee.manager?.id || 'none',
        hireDate: formatDateForInput(employee.hireDate),
        probationEndDate: formatDateForInput((employee as any).probationEndDate),
        contractEndDate: formatDateForInput((employee as any).contractEndDate),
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
        isActive: employee.isActive !== undefined ? employee.isActive : true,
        emergencyContactName: (employee as any).emergencyContactName || '',
        emergencyContactPhone: (employee as any).emergencyContactPhone || '',
        emergencyContactRelation: (employee as any).emergencyContactRelation || '',
      })
    }
  }, [employee])

  const handleInputChange = (field: string, value: any) => {
    setFormData((prev: any) => {
      const newData = { ...prev, [field]: value }
      if (field === 'basicSalary') {
        newData.salary = calculateTotalSalary(Number(value) || 0, newData.allowances || [])
      }
      return newData
    })
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }))
    }
  }

  const handleAllowanceChange = (index: number, field: 'name' | 'amount', value: string | number) => {
    const newAllowances = [...formData.allowances]
    newAllowances[index] = { ...newAllowances[index], [field]: value }
    setFormData((prev: any) => ({ 
      ...prev, 
      allowances: newAllowances,
      salary: calculateTotalSalary(Number(prev.basicSalary) || 0, newAllowances)
    }))
  }

  const handleSubmit = async () => {
    if (!employee) return

    const { success, errors: fieldErrors, firstError } = validateForm(employeeEditSchema, formData)
    if (!success) {
      setErrors(fieldErrors)
      toast.error(firstError ?? "Please fix the highlighted fields")
      return
    }

    try {
      if (isSelf) {
        // Limited update by employee
        const res: any = await apiClient.updateProfile({
          phone: formData.phone,
          address: formData.address,
          city: formData.city,
          country: formData.country,
          emergencyContactName: formData.emergencyContactName,
          emergencyContactPhone: formData.emergencyContactPhone,
          emergencyContactRelation: (formData as any).emergencyContactRelation,
        } as any)
        if (res.success) {
          toast.success("Profile updated successfully")
          setIsEditing(false)
          // Invalidate user query to refresh local storage store
          apiClient.getProfile().then((r: ApiResponse<any>) => { if(r.success) initializeAuth() })
        } else {
          toast.error(res.message || "Update failed")
        }
      } else {
        // Full update by HR/Admin
        const res: any = await updateEmployeeMutation.mutateAsync({ id: employee.id, updates: formData })
        if (res.success) {
          setIsEditing(false)
        } else {
          toast.error(res.message || "Update failed")
          // Re-fetch to sync state if there was a partial failure or DB mismatch
          rollupQuery.refetch()
        }
      }
    } catch (error) {
       toast.error("An unexpected error occurred")
    }
  }

  const handleCancelEdit = () => {
    setIsEditing(false)
    setErrors({})
    // Data will re-init from useEffect[employee]
  }

  const handleDeleteEmployee = async () => {
    if (!employee) return
    try {
      await deleteEmployeeMutation.mutateAsync(employee.id)
      toast.success('Employee record archived successfully!')
      router.push('/employees')
    } catch (error) {}
  }

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'ADMIN': return 'bg-red-100 text-red-800'
      case 'MANAGER': return 'bg-blue-100 text-blue-800'
      case 'HR': return 'bg-green-100 text-green-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  if (isLoading) return <DetailPageSkeleton />
  if (error || !employee) return <div className="p-8 text-center text-destructive">Error loading employee data.</div>

  const tenure = employee.hireDate ? calculateTenure(employee.hireDate) : 'N/A'

  return (
    <div className="space-y-6">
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
      <Card className="overflow-hidden border-0 shadow-lg bg-gradient-to-r from-blue-600 to-indigo-700 text-white">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row items-center gap-6">
            <Avatar className="h-28 w-24 rounded-2xl border-4 border-white/20 shadow-xl">
              <AvatarImage src={employee.avatar} />
              <AvatarFallback className="text-2xl bg-white/10 text-white font-bold">
                {employee.firstName[0]}{employee.lastName[0]}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 text-center md:text-left min-w-0">
               <h1 className="text-3xl font-extrabold truncate">{employee.firstName} {employee.lastName}</h1>
               <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 mt-2">
                 <Badge className="bg-white/20 hover:bg-white/30 text-white border-0">{employee.position?.title || employee.role}</Badge>
                 <Badge className="bg-white/20 hover:bg-white/30 text-white border-0">{employee.department?.name || 'No Dept'}</Badge>
                 <div className="flex items-center gap-1.5 text-blue-100 text-sm font-medium ml-2">
                    <Clock className="h-4 w-4" /> {tenure}
                 </div>
               </div>
            </div>
            <div className="flex gap-2">
              {!isEditing ? (
                <Button variant="secondary" className="font-bold shadow-md" onClick={() => setIsEditing(true)}>
                  <Edit className="h-4 w-4 mr-2" /> Edit Profile
                </Button>
              ) : (
                <>
                  <Button variant="outline" className="bg-white/10 hover:bg-white/20 border-white/20 text-white font-bold" onClick={handleCancelEdit}>Cancel</Button>
                  <Button variant="secondary" className="font-bold" onClick={handleSubmit} disabled={updateEmployeeMutation.isPending}>
                    <Save className="h-4 w-4 mr-2" /> Save
                  </Button>
                </>
              )}
              {isAdminOrHR && !isSelf && (
                 <Button variant="destructive" className="shadow-md" onClick={() => setShowDeleteModal(true)} disabled={isLastAdmin}>
                   <Trash2 className="h-4 w-4" />
                 </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-1 space-y-6">
           <Tabs value={activeTab} onValueChange={setActiveTab} orientation="vertical" className="w-full">
              <TabsList className="flex flex-col h-auto w-full p-1 bg-muted/50 rounded-xl space-y-1">
                 <TabsTrigger value="personal" className="w-full justify-start gap-2 h-11 px-4 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                    <User className="h-4 w-4" /> Personal
                 </TabsTrigger>
                 <TabsTrigger value="job" className="w-full justify-start gap-2 h-11 px-4 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                    <Briefcase className="h-4 w-4" /> Job Details
                 </TabsTrigger>
                 <TabsTrigger value="onboarding" className="w-full justify-start gap-2 h-11 px-4 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                    <CheckCircle2 className="h-4 w-4" /> Onboarding
                 </TabsTrigger>
                 <TabsTrigger value="timeline" className="w-full justify-start gap-2 h-11 px-4 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                    <TrendingUp className="h-4 w-4" /> Timeline
                 </TabsTrigger>
                 {(isAdminOrHR || isSelf) && (
                   <TabsTrigger value="financial" className="w-full justify-start gap-2 h-11 px-4 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                      <DollarSign className="h-4 w-4" /> Financials
                   </TabsTrigger>
                 )}
                 <TabsTrigger value="documents" className="w-full justify-start gap-2 h-11 px-4 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                    <FileText className="h-4 w-4" /> Documents
                 </TabsTrigger>
                 {isAdminOrHR && (
                   <TabsTrigger value="history" className="w-full justify-start gap-2 h-11 px-4 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                      <HistoryIcon className="h-4 w-4" /> History
                   </TabsTrigger>
                 )}
              </TabsList>
           </Tabs>

           <Card className="border-0 shadow-md">
             <CardHeader className="pb-2">
               <CardTitle className="text-sm font-bold text-muted-foreground uppercase tracking-widest">Reporting To</CardTitle>
             </CardHeader>
             <CardContent>
                {employee.manager ? (
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className="bg-primary/10 text-primary font-bold">{employee.manager.firstName[0]}{employee.manager.lastName[0]}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">{employee.manager.firstName} {employee.manager.lastName}</p>
                      <p className="text-xs text-muted-foreground truncate">{employee.manager.email}</p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground italic">No manager assigned</p>
                )}
             </CardContent>
           </Card>
        </div>

        <div className="lg:col-span-3">
          <Tabs value={activeTab} className="w-full m-0">
            <TabsContent value="personal" className="mt-0 space-y-6">
               <Card className="border-0 shadow-md">
                 <CardHeader className="border-b bg-muted/20">
                    <CardTitle>Personal Information</CardTitle>
                    <CardDescription>Basic contact details and personal records.</CardDescription>
                 </CardHeader>
                 <CardContent className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                       <div className="space-y-6">
                          <DataField label="First Name" value={formData.firstName} editing={isEditing} field="firstName" onChange={handleInputChange} error={errors.firstName} />
                          <DataField label="Last Name" value={formData.lastName} editing={isEditing} field="lastName" onChange={handleInputChange} error={errors.lastName} />
                          <DataField label="Email Address" value={formData.email} editing={isEditing && isAdminOrHR} field="email" onChange={handleInputChange} type="email" error={errors.email} />
                          <DataField label="Phone Number" value={formData.phone} editing={isEditing} field="phone" onChange={handleInputChange} type="tel" error={errors.phone} />
                       </div>
                       <div className="space-y-6">
                          <DataField label="Date of Birth" value={formData.dateOfBirth} editing={isEditing} field="dateOfBirth" onChange={handleInputChange} type="date" />
                          <DataField label="Address" value={formData.address} editing={isEditing} field="address" onChange={handleInputChange} />
                          <div className="grid grid-cols-2 gap-4">
                             <DataField label="City" value={formData.city} editing={isEditing} field="city" onChange={handleInputChange} />
                             <DataField label="Country" value={formData.country} editing={isEditing} field="country" onChange={handleInputChange} />
                          </div>
                       </div>
                    </div>
                 </CardContent>
               </Card>

               <Card className="border-0 shadow-md">
                 <CardHeader className="border-b bg-muted/20">
                    <CardTitle>Emergency Contacts</CardTitle>
                 </CardHeader>
                 <CardContent className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                       <DataField label="Contact Name" value={formData.emergencyContactName} editing={isEditing} field="emergencyContactName" onChange={handleInputChange} />
                       <div className="grid grid-cols-2 gap-4">
                          <DataField label="Phone" value={formData.emergencyContactPhone} editing={isEditing} field="emergencyContactPhone" onChange={handleInputChange} />
                          <DataField label="Relation" value={formData.emergencyContactRelation} editing={isEditing} field="emergencyContactRelation" onChange={handleInputChange} />
                       </div>
                    </div>
                 </CardContent>
               </Card>
            </TabsContent>

            <TabsContent value="job" className="mt-0 space-y-6">
               <Card className="border-0 shadow-md">
                 <CardHeader className="border-b bg-muted/20">
                    <CardTitle>Job Details</CardTitle>
                    <CardDescription>Organizational unit, position, and employment terms.</CardDescription>
                 </CardHeader>
                 <CardContent className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                       <div className="space-y-6">
                          <div className="space-y-2">
                             <Label className="text-xs font-bold uppercase text-muted-foreground">Department</Label>
                             {isEditing && canEditSensitive ? (
                               <Select value={formData.departmentId} onValueChange={(v) => handleInputChange('departmentId', v)}>
                                  <SelectTrigger><SelectValue /></SelectTrigger>
                                  <SelectContent>
                                     {departments.map((d: any) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                                  </SelectContent>
                               </Select>
                             ) : (
                               <p className="text-sm font-bold flex items-center gap-2"><Building className="h-4 w-4 text-blue-500" /> {employee.department?.name || '—'}</p>
                             )}
                          </div>
                          <div className="space-y-2">
                             <Label className="text-xs font-bold uppercase text-muted-foreground">Position / Title</Label>
                             {isEditing && canEditSensitive ? (
                                <Combobox 
                                   options={positions.map(p => ({ value: p.id, label: p.title }))}
                                   value={formData.positionId}
                                   onValueChange={(v) => handleInputChange('positionId', v)}
                                   disabled={!formData.departmentId}
                                />
                             ) : (
                               <p className="text-sm font-bold flex items-center gap-2"><Briefcase className="h-4 w-4 text-indigo-500" /> {employee.position?.title || '—'}</p>
                             )}
                          </div>
                          <div className="space-y-2">
                             <Label className="text-xs font-bold uppercase text-muted-foreground">Primary Role</Label>
                             {isEditing && canEditSensitive && currentUser?.role === 'ADMIN' ? (
                                <Select value={formData.role} onValueChange={(v) => handleInputChange('role', v)}>
                                   <SelectTrigger><SelectValue /></SelectTrigger>
                                   <SelectContent>
                                      {['ADMIN', 'MANAGER', 'HR', 'EMPLOYEE'].map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                                   </SelectContent>
                                </Select>
                             ) : (
                               <Badge className={getRoleBadgeColor(employee.role)}>{employee.role}</Badge>
                             )}
                          </div>
                       </div>
                       <div className="space-y-6">
                          <DataField label="Hire Date" value={formData.hireDate} editing={isEditing && canEditSensitive} field="hireDate" onChange={handleInputChange} type="date" />
                          <DataField label="Probation End" value={formData.probationEndDate} editing={isEditing && canEditSensitive} field="probationEndDate" onChange={handleInputChange} type="date" />
                          <DataField label="Contract End" value={formData.contractEndDate} editing={isEditing && canEditSensitive} field="contractEndDate" onChange={handleInputChange} type="date" />
                          <div className="space-y-2">
                             <Label className="text-xs font-bold uppercase text-muted-foreground">Employment Type</Label>
                             {isEditing && canEditSensitive ? (
                                <Select value={formData.employmentType} onValueChange={(v) => handleInputChange('employmentType', v)}>
                                   <SelectTrigger><SelectValue /></SelectTrigger>
                                   <SelectContent>
                                      {['FULL_TIME', 'PART_TIME', 'CONTRACTOR', 'INTERN'].map(t => <SelectItem key={t} value={t}>{t.replace('_', ' ')}</SelectItem>)}
                                   </SelectContent>
                                </Select>
                             ) : (
                               <p className="text-sm font-medium">{formData.employmentType.replace('_', ' ')}</p>
                             )}
                          </div>
                          <div className="space-y-2">
                             <Label className="text-xs font-bold uppercase text-muted-foreground">Account Status</Label>
                             {isEditing && canEditSensitive ? (
                                <div className="flex items-center gap-3 h-10 px-3 rounded-lg border border-input bg-surface-sunken">
                                   <Switch checked={formData.isActive} onCheckedChange={(v) => handleInputChange('isActive', v)} />
                                   <span className="text-xs font-bold">{formData.isActive ? 'ACTIVE' : 'INACTIVE'}</span>
                                </div>
                             ) : (
                               <Badge className={employee.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}>{employee.isActive ? 'ACTIVE' : 'DEACTIVATED'}</Badge>
                             )}
                          </div>
                       </div>
                    </div>
                 </CardContent>
               </Card>
            </TabsContent>

            <TabsContent value="onboarding" className="mt-0">
               <Card className="border-0 shadow-md">
                  <CardHeader className="bg-muted/20 border-b">
                     <CardTitle>Onboarding Progress</CardTitle>
                     <CardDescription>Track onboarding tasks and completion status.</CardDescription>
                  </CardHeader>
                  <CardContent className="p-6">
                    {onboardingLoading ? (
                       <TableSkeleton rows={3} />
                    ) : onboardingProcess ? (
                       <div className="space-y-8">
                          <div className="space-y-2">
                             <div className="flex justify-between text-sm font-bold">
                                <span>Overall Completion</span>
                                <span>{Math.round((onboardingProcess.tasks.filter((t:any) => t.completedAt).length / onboardingProcess.tasks.length) * 100)}%</span>
                             </div>
                             <Progress value={(onboardingProcess.tasks.filter((t:any) => t.completedAt).length / onboardingProcess.tasks.length) * 100} className="h-3" />
                          </div>
                          <div className="rounded-md border">
                             <Table>
                                <TableHeader>
                                   <TableRow>
                                      <TableHead>Task</TableHead>
                                      <TableHead>Category</TableHead>
                                      <TableHead>Status</TableHead>
                                   </TableRow>
                                </TableHeader>
                                <TableBody>
                                   {onboardingProcess.tasks.map((task: any) => (
                                      <TableRow key={task.id}>
                                         <TableCell className="font-medium">{task.title}</TableCell>
                                         <TableCell><Badge variant="outline">{task.category}</Badge></TableCell>
                                         <TableCell>
                                            {task.completedAt ? (
                                               <Badge className="bg-green-100 text-green-700 border-green-200">Completed</Badge>
                                            ) : (
                                               <Badge variant="secondary">Pending</Badge>
                                            )}
                                         </TableCell>
                                      </TableRow>
                                   ))}
                                </TableBody>
                             </Table>
                          </div>
                       </div>
                    ) : (
                       <div className="py-12 text-center">
                          <CheckCircle2 className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-20" />
                          <p className="text-muted-foreground font-medium">No active onboarding process found.</p>
                       </div>
                    )}
                  </CardContent>
               </Card>
            </TabsContent>

            <TabsContent value="timeline" className="mt-0">
               <Card className="border-0 shadow-md">
                  <CardHeader className="bg-muted/20 border-b">
                     <CardTitle>Career Timeline</CardTitle>
                     <CardDescription>Visual history of major milestones and changes.</CardDescription>
                  </CardHeader>
                  <CardContent className="p-8">
                     <div className="relative space-y-8 before:absolute before:inset-0 before:ml-5 before:-translate-x-px before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-slate-300 before:to-transparent">
                        {timelineItems.map((item, i) => (
                           <div key={i} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                              <div className="flex items-center justify-center w-10 h-10 rounded-full border border-white bg-slate-300 group-[.is-active]:bg-primary text-slate-500 group-[.is-active]:text-primary-foreground shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2">
                                 {item.type === 'hire' ? <User className="h-4 w-4" /> : item.type === 'salary' ? <DollarSign className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}
                              </div>
                              <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-4 rounded-xl border border-slate-200 bg-white shadow">
                                 <div className="flex items-center justify-between space-x-2 mb-1">
                                    <div className="font-bold text-slate-900">{item.title}</div>
                                    <time className="font-mono text-xs font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-full">{new Date(item.date).toLocaleDateString()}</time>
                                 </div>
                                 <div className="text-slate-500 text-sm">{item.description}</div>
                              </div>
                           </div>
                        ))}
                     </div>
                  </CardContent>
               </Card>
            </TabsContent>

            <TabsContent value="financial" className="mt-0 space-y-6">
               <Card className="border-0 shadow-md">
                 <CardHeader className="border-b bg-muted/20">
                    <CardTitle>Financial Summary</CardTitle>
                    <CardDescription>Salary, compensation, and payment components.</CardDescription>
                 </CardHeader>
                 <CardContent className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                       <Card className="bg-primary/5 border-primary/10 shadow-none">
                          <CardContent className="p-4 flex items-center justify-between">
                             <div>
                                <p className="text-[10px] font-black uppercase text-primary/60 tracking-widest">Annual Gross (Est.)</p>
                                <p className="text-2xl font-black text-primary">${(Number(formData.salary) * 12).toLocaleString()}</p>
                             </div>
                             <TrendingUp className="h-8 w-8 text-primary/20" />
                          </CardContent>
                       </Card>
                       <Card className="bg-green-50 border-green-100 shadow-none">
                          <CardContent className="p-4 flex items-center justify-between">
                             <div>
                                <p className="text-[10px] font-black uppercase text-green-600/60 tracking-widest">Monthly Net</p>
                                <p className="text-2xl font-black text-green-600">${Number(formData.salary).toLocaleString()}</p>
                             </div>
                             <DollarSign className="h-8 w-8 text-green-200" />
                          </CardContent>
                       </Card>
                    </div>

                    <div className="space-y-6">
                       <DataField label="Basic Monthly Salary" value={formData.basicSalary} editing={isEditing && canEditSensitive} field="basicSalary" onChange={handleInputChange} type="number" />
                       
                       <div className="space-y-4">
                          <div className="flex items-center justify-between">
                             <Label className="text-xs font-bold uppercase text-muted-foreground tracking-widest">Active Allowances</Label>
                             {isEditing && canEditSensitive && (
                               <Button variant="ghost" size="sm" className="h-7 text-xs text-primary" onClick={() => handleAllowanceChange(formData.allowances.length, 'name', '')}>
                                  <Plus className="h-3 w-3 mr-1" /> Add Component
                               </Button>
                             )}
                          </div>
                          <div className="space-y-2">
                             {formData.allowances.map((a: any, i: number) => (
                               <div key={i} className="flex items-center gap-3 p-3 rounded-lg border bg-surface-sunken">
                                  {isEditing && canEditSensitive ? (
                                    <>
                                       <Input value={a.name} onChange={(e) => handleAllowanceChange(i, 'name', e.target.value)} placeholder="Name" className="flex-1 h-8 text-xs" />
                                       <Input type="number" value={a.amount} onChange={(e) => handleAllowanceChange(i, 'amount', e.target.value)} placeholder="0.00" className="w-24 h-8 text-xs" />
                                       <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setFormData((p:any) => ({ ...p, allowances: p.allowances.filter((_:any,idx:number) => idx !== i)}))}><Trash2 className="h-3.5 w-3.5" /></Button>
                                    </>
                                  ) : (
                                    <>
                                       <span className="flex-1 text-sm font-medium">{a.name}</span>
                                       <span className="text-sm font-bold">${Number(a.amount).toLocaleString()}</span>
                                    </>
                                  )}
                               </div>
                             ))}
                          </div>
                       </div>
                    </div>
                 </CardContent>
               </Card>

               <Card className="border-0 shadow-md">
                 <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2"><HistoryIcon className="h-4 w-4" /> Salary Revision History</CardTitle>
                 </CardHeader>
                 <CardContent className="p-0 border-t">
                    <Table>
                       <TableHeader>
                          <TableRow className="bg-muted/30">
                             <TableHead className="text-[10px] uppercase font-black">Date</TableHead>
                             <TableHead className="text-[10px] uppercase font-black">Previous</TableHead>
                             <TableHead className="text-[10px] uppercase font-black">New Salary</TableHead>
                             <TableHead className="text-[10px] uppercase font-black text-right">Reason</TableHead>
                          </TableRow>
                       </TableHeader>
                       <TableBody>
                          {salaryRevisions.map(r => (
                            <TableRow key={r.id}>
                               <TableCell className="text-sm font-medium">{new Date(r.effectiveDate).toLocaleDateString()}</TableCell>
                               <TableCell className="text-sm">${Number(r.previousSalary).toLocaleString()}</TableCell>
                               <TableCell className="text-sm font-bold text-primary">${Number(r.newSalary).toLocaleString()}</TableCell>
                               <TableCell className="text-sm text-right text-muted-foreground italic truncate max-w-[200px]">{r.reason || '—'}</TableCell>
                            </TableRow>
                          ))}
                       </TableBody>
                    </Table>
                 </CardContent>
               </Card>
            </TabsContent>

            <TabsContent value="documents" className="mt-0">
               <Card className="border-0 shadow-md">
                  <CardHeader className="bg-muted/20 border-b flex flex-row items-center justify-between">
                     <div>
                        <CardTitle>Personnel File</CardTitle>
                        <CardDescription>Official documents, IDs, and signed contracts.</CardDescription>
                     </div>
                     <div className="relative">
                        <Input type="file" className="hidden" id="doc-upload" onChange={handleFileUpload} disabled={isUploading} />
                        <Button variant="outline" size="sm" asChild disabled={isUploading}>
                           <label htmlFor="doc-upload" className="cursor-pointer flex items-center">
                              {isUploading ? <RefreshCw className="h-3.5 w-3.5 mr-2 animate-spin" /> : <Plus className="h-3.5 w-3.5 mr-2" />}
                              Upload
                           </label>
                        </Button>
                     </div>
                  </CardHeader>
                  <CardContent className="p-0">
                    {documentsLoading ? (
                       <div className="p-6"><TableSkeleton rows={3} /></div>
                    ) : documents.length > 0 ? (
                       <Table>
                          <TableHeader>
                             <TableRow>
                                <TableHead>Document Name</TableHead>
                                <TableHead>Category</TableHead>
                                <TableHead>Uploaded</TableHead>
                                <TableHead className="text-right">Actions</TableHead>
                             </TableRow>
                          </TableHeader>
                          <TableBody>
                             {documents.map((doc: any) => (
                                <TableRow key={doc.id}>
                                   <TableCell className="font-bold flex items-center gap-2">
                                      <FileText className="h-4 w-4 text-blue-500" /> {doc.title}
                                   </TableCell>
                                   <TableCell><Badge variant="secondary" className="text-[10px] uppercase font-bold tracking-widest">{doc.category}</Badge></TableCell>
                                   <TableCell className="text-xs text-muted-foreground">{new Date(doc.createdAt).toLocaleDateString()}</TableCell>
                                   <TableCell className="text-right">
                                      <div className="flex justify-end gap-1">
                                         <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                                            <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" /></a>
                                         </Button>
                                         <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive">
                                            <Trash2 className="h-4 w-4" />
                                         </Button>
                                      </div>
                                   </TableCell>
                                </TableRow>
                             ))}
                          </TableBody>
                       </Table>
                    ) : (
                       <div className="py-20 text-center">
                          <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground mx-auto mb-4"><FileText className="h-6 w-6" /></div>
                          <p className="text-muted-foreground font-medium">Digital document vault is empty.</p>
                       </div>
                    )}
                  </CardContent>
               </Card>
            </TabsContent>

            <TabsContent value="history" className="mt-0">
               <Card className="border-0 shadow-md">
                  <CardHeader className="bg-muted/20 border-b">
                     <CardTitle>Disciplinary & Incidents</CardTitle>
                     <CardDescription>Formal records of warnings or performance issues.</CardDescription>
                  </CardHeader>
                  <CardContent className="p-0">
                     <Table>
                        <TableHeader>
                           <TableRow className="bg-muted/30">
                              <TableHead className="text-[10px] uppercase font-black">Date</TableHead>
                              <TableHead className="text-[10px] uppercase font-black">Type</TableHead>
                              <TableHead className="text-[10px] uppercase font-black">Description</TableHead>
                              <TableHead className="text-[10px] uppercase font-black text-right">Action</TableHead>
                           </TableRow>
                        </TableHeader>
                        <TableBody>
                           {disciplinaryActions.map((d: any) => (
                             <TableRow key={d.id}>
                                <TableCell className="text-sm font-medium">{new Date(d.actionDate).toLocaleDateString()}</TableCell>
                                <TableCell><Badge variant="outline" className="text-[10px] font-bold">{d.type}</Badge></TableCell>
                                <TableCell className="text-sm text-muted-foreground truncate max-w-[300px]">{d.description}</TableCell>
                                <TableCell className="text-right">
                                   <Button variant="ghost" size="sm" className="h-8 text-xs">View Details</Button>
                                </TableCell>
                             </TableRow>
                           ))}
                           {disciplinaryActions.length === 0 && (
                             <TableRow>
                                <TableCell colSpan={4} className="py-12 text-center text-muted-foreground italic">No disciplinary records found.</TableCell>
                             </TableRow>
                           )}
                        </TableBody>
                     </Table>
                  </CardContent>
               </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      <AlertDialog open={showDeleteModal} onOpenChange={setShowDeleteModal}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive Employee Record?</AlertDialogTitle>
            <AlertDialogDescription>
              This will deactivate the account and anonymize their email for privacy while preserving payroll and attendance history. This action cannot be reversed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button variant="destructive" onClick={handleDeleteEmployee}>Archive Record</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function DataField({ label, value, editing, field, onChange, type = "text", error }: any) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">{label}</Label>
      {editing ? (
        <div className="space-y-1">
          <Input 
            type={type} 
            value={value || ''} 
            onChange={(e) => onChange(field, e.target.value)} 
            className={cn("h-10 border-input bg-surface-raised", error && "border-destructive focus-visible:ring-destructive")}
          />
          {error && <p className="text-[10px] font-bold text-destructive">{error}</p>}
        </div>
      ) : (
        <p className="text-sm font-bold text-foreground truncate">{value || '—'}</p>
      )}
    </div>
  )
}

function calculateTenure(hireDate: string) {
  const hire = new Date(hireDate)
  const now = new Date()
  const diffTime = Math.abs(now.getTime() - hire.getTime())
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  const years = Math.floor(diffDays / 365)
  const months = Math.floor((diffDays % 365) / 30)
  if (years > 0) return `${years} yr${years > 1 ? 's' : ''} ${months} mo${months > 1 ? 's' : ''}`
  return `${months} mo${months > 1 ? 's' : ''}`
}
