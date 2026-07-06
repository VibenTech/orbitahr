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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
  Fingerprint,
  Briefcase,
  Camera,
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
  KeyRound,
  Copy,
  Eye,
  EyeOff,
  XCircle,
} from "lucide-react"
import Link from "next/link"
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb"
import { useUser, useInitialize } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { EmployeeOverridesTab } from "@/components/employees/overrides-tab"
import { useEmployeesRollup, deriveEmployeeOrgStats, useEmployee, useDeleteEmployee, useUpdateEmployee, useEmployeeDepartments, useEmployeePositionsByDepartment, useEmployeePositions, useEmployeeManagers } from "@/lib/hooks/use-employees"
import { useUserAttendanceRecords } from "@/lib/hooks/use-attendance"
import { useCurrencies } from "@/lib/hooks/use-currencies"
import { toast } from "sonner"
import { DetailPageSkeleton, TableSkeleton } from "@/components/ui/skeletons"
import { apiClient, ApiResponse } from "@/lib/api"
import { z } from "zod"
import { useTranslation } from "react-i18next"
import { useQueryClient } from "@tanstack/react-query"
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

export default function EmployeeProfilePage() {
  const { t, i18n } = useTranslation()
  const params = useParams()
  const router = useRouter()
  const currentUser = useUser()
  const hasPermission = useHasPermission()
  const initializeAuth = useInitialize()
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [showResetPasswordModal, setShowResetPasswordModal] = useState(false)
  const [resetPasswordMode, setResetPasswordMode] = useState<"generate" | "set">("generate")
  const [resetNewPassword, setResetNewPassword] = useState("")
  const [resetConfirmPassword, setResetConfirmPassword] = useState("")
  const [showResetNewPassword, setShowResetNewPassword] = useState(false)
  const [showResetConfirmPassword, setShowResetConfirmPassword] = useState(false)
  const [resetPasswordError, setResetPasswordError] = useState("")
  const [isResettingPassword, setIsResettingPassword] = useState(false)
  const [generatedTempPassword, setGeneratedTempPassword] = useState("")
  const [isEditing, setIsEditing] = useState(false)
  const [formData, setFormData] = useState<any>({
    allowances: [],
    employmentType: 'FULL_TIME'
  })
  const [uploadingImage, setUploadingImage] = useState(false)

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadingImage(true)
    const loadingToast = toast.loading(t('common.loading', 'Uploading image...'))
    try {
      const res = await apiClient.uploadFile(file, {
        category: 'avatars',
      })
      if (!res.success || !res.data?.url) {
        throw new Error(res.message || t('profile.upload_failed', 'Upload failed'))
      }

      toast.dismiss(loadingToast)
      toast.success(t('profile.picture_uploaded', 'Image uploaded successfully'))
      setFormData((prev: any) => ({ ...prev, avatarUrl: res.data!.url }))
    } catch (err) {
      toast.dismiss(loadingToast)
      toast.error(err instanceof Error ? err.message : t('profile.upload_failed', 'Upload failed'))
    } finally {
      setUploadingImage(false)
    }
  }
  const [errors, setErrors] = useState<Record<string, string | undefined>>({})
  const [activeTab, setActiveTab] = useState("personal")

  const employeeId = params.id as string
  const isSelf = currentUser?.id === employeeId
  const isAdminOrHR = hasPermission("employees:edit")
  const canManageAdmin = currentUser?.role === "ADMIN" || currentUser?.isSuperAdmin || (currentUser?.permissions?.includes('manage_admin_users') ?? false)
  const canEditSensitive = isAdminOrHR

  const [salaryRevisions, setSalaryRevisions] = useState<any[]>([])
  const [salaryHistoryLoading, setSalaryHistoryLoading] = useState(false)
  const [showSalaryDialog, setShowSalaryDialog] = useState(false)
  
  const [disciplinaryActions, setDisciplinaryActions] = useState<any[]>([])
  const [disciplinaryLoading, setDisciplinaryLoading] = useState(false)
  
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
  const { data: currencies = [] } = useCurrencies(true)
  // Symbol of the employee's selected currency (falls back to their stored ref, then $)
  const currencySymbol =
    currencies.find((c) => c.id === formData.currencyId)?.symbol ??
    employee?.currencyRef?.symbol ??
    "$"

  const timelineItems = useMemo(() => {
    if (!employee) return []
    const items = [
      { 
        date: employee.hireDate, 
        title: t('profile.joined_company'), 
        description: t('profile.joined_as', { role: employee.role, department: employee.department?.name || t('profile.organization') }), 
        type: "hire" 
      }
    ]
    salaryRevisions.forEach(r => items.push({ 
      date: r.effectiveDate, 
      title: t('profile.salary_revision'), 
      description: t('profile.salary_updated_to', { amount: Number(r.newSalary).toLocaleString(), reason: r.reason || 'N/A' }), 
      type: "salary" 
    }))
    disciplinaryActions.forEach(d => items.push({ 
      date: d.actionDate, 
      title: t('profile.employee_record_type', { type: d.type }), 
      description: d.description, 
      type: "incident" 
    }))
    
    return items.sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  }, [employee, salaryRevisions, disciplinaryActions, t])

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
      const res = await apiClient.getOnboardingProcessByUserId(id)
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
          toast.success(t('profile.upload_success'))
          loadDocuments(employee.id)
        }
      }
    } catch (err) {
      toast.error(t('profile.upload_failed'))
    } finally {
      setIsUploading(false)
    }
  }

  useEffect(() => {
    if (employeeId) {
      if (activeTab === 'onboarding' && !onboardingProcess) loadOnboardingStatus(employeeId)
      if (activeTab === 'documents' && documents.length === 0) loadDocuments(employeeId)
      if (activeTab === 'financial' && salaryRevisions.length === 0) loadSalaryRevisions(employeeId)
    }
  }, [employeeId, activeTab])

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
        departmentId: employee.department?.id || employee.departmentId || '',
        positionId: employee.position?.id || employee.positionId || '',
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
        currencyId: employee.currencyId || employee.currencyRef?.id || '',
        allowances: allowances,
        notes: employee.notes || '',
        isActive: employee.isActive !== undefined ? employee.isActive : true,
        emergencyContactName: employee.emergencyContactName || '',
        emergencyContactPhone: employee.emergencyContactPhone || '',
        emergencyContactRelation: employee.emergencyContactRelation || '',
        avatarUrl: employee.avatarUrl || employee.avatar || '',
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
    setFormData((prev: any) => {
      const currentAllowances = prev.allowances || []
      const newAllowances = [...currentAllowances]
      if (index >= newAllowances.length) {
        newAllowances.push({ name: '', amount: 0 })
      }
      newAllowances[index] = { ...newAllowances[index], [field]: value }
      return { 
        ...prev, 
        allowances: newAllowances,
        salary: calculateTotalSalary(Number(prev.basicSalary) || 0, newAllowances)
      }
    })
  }

  // Zod schemas with translations
  const employeeEditSchema = z.object({
    firstName: requiredText(t('profile.first_name'), LIMITS.NAME),
    lastName: requiredText(t('profile.last_name'), LIMITS.NAME),
    email: emailField(),
    phone: z
      .string()
      .trim()
      .max(LIMITS.PHONE, t('validation.phone_max', { max: LIMITS.PHONE }))
      .optional()
      .or(z.literal("")),
    dateOfBirth: optionalText(t('profile.dob'), LIMITS.TINY),
    role: requiredText(t('employees.role'), LIMITS.TINY),
    departmentId: requiredText(t('employees.department'), LIMITS.SHORT),
    positionId: optionalText(t('employees.position'), LIMITS.SHORT),
    managerId: optionalText(t('profile.manager'), LIMITS.SHORT),
    hireDate: requiredText(t('employees.hire_date'), LIMITS.TINY),
    probationEndDate: optionalText(t('profile.probation_end'), LIMITS.TINY),
    contractEndDate: optionalText(t('profile.contract_end'), LIMITS.TINY),
    jobType: requiredText(t('profile.job_type'), LIMITS.TINY),
    employmentType: requiredText(t('profile.employment_type'), LIMITS.TINY),
    workingHours: z.coerce
      .number({ invalid_type_error: t('validation.number_required') })
      .min(1, t('validation.min_value', { min: 1 }))
      .max(168, t('validation.max_value', { max: 168 })),
    address: optionalLongText(t('profile.address'), LIMITS.MEDIUM),
    city: optionalText(t('profile.city'), LIMITS.SHORT),
    country: optionalText(t('profile.country'), LIMITS.SHORT),
    basicSalary: z.coerce
      .number({ invalid_type_error: t('validation.number_required') })
      .min(0, t('validation.min_value', { min: 0 }))
      .max(LIMITS.MONEY_MAX, t('validation.max_value', { max: LIMITS.MONEY_MAX })),
    allowances: z
      .array(
        z.object({
          id: z.string().optional(),
          name: requiredText(t('profile.allowance_name'), LIMITS.NAME),
          amount: z.coerce
            .number({ invalid_type_error: t('validation.number_required') })
            .min(0, t('validation.min_value', { min: 0 }))
            .max(LIMITS.MONEY_MAX, t('validation.max_value', { max: LIMITS.MONEY_MAX })),
        }).passthrough(),
      )
      .max(50, t('validation.max_items', { max: 50 }))
      .optional(),
    notes: optionalLongText(t('common.notes'), LIMITS.LONG),
    isActive: z.boolean().optional(),
    emergencyContactName: optionalText(t('profile.contact_name'), LIMITS.NAME),
    emergencyContactPhone: optionalText(t('profile.phone'), LIMITS.PHONE),
    emergencyContactRelation: optionalText(t('profile.relation'), LIMITS.TINY),
  })

  const handleSubmit = async () => {
    if (!employee) return

    const { success, errors: fieldErrors, firstError } = validateForm(employeeEditSchema, formData)
    if (!success) {
      setErrors(fieldErrors)
      toast.error(firstError ?? t('validation.fix_errors'))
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
          toast.success(t('profile.update_success'))
          setIsEditing(false)
          // Invalidate user query to refresh local storage store
          apiClient.getProfile().then((r: ApiResponse<any>) => { if(r.success) initializeAuth() })
        } else {
          toast.error(res.message || t('profile.update_failed'))
        }
      } else {
        // Full update by HR/Admin
        const sanitizedData = {
          ...formData,
          managerId: formData.managerId === 'none' ? null : formData.managerId,
          departmentId: formData.departmentId || null,
          positionId: formData.positionId || null,
        }
        try {
          await updateEmployeeMutation.mutateAsync({ id: employee.id, updates: sanitizedData })
          setIsEditing(false)
        } catch {
          // onError in the mutation already shows the error toast
        }
        return
      }
    } catch (error) {
       toast.error(t('common.unexpected_error'))
    }
  }

  const handleCancelEdit = () => {
    setIsEditing(false)
    setErrors({})
  }

  const handleDeleteEmployee = async () => {
    if (!employee) return
    try {
      await deleteEmployeeMutation.mutateAsync(employee.id)
      toast.success(t('profile.archive_success'))
      router.push('/employees')
    } catch (error) {}
  }

  const closeResetPasswordModal = () => {
    setShowResetPasswordModal(false)
    setResetPasswordMode("generate")
    setResetNewPassword("")
    setResetConfirmPassword("")
    setShowResetNewPassword(false)
    setShowResetConfirmPassword(false)
    setResetPasswordError("")
    setGeneratedTempPassword("")
  }

  const resetPasswordsMatch = resetNewPassword.length > 0 && resetNewPassword === resetConfirmPassword
  const resetPasswordsMismatch = resetConfirmPassword.length > 0 && resetNewPassword !== resetConfirmPassword
  const isResetPasswordSubmitDisabled =
    isResettingPassword ||
    (resetPasswordMode === "set" && (resetNewPassword.length < 8 || !resetPasswordsMatch))

  const handleResetPassword = async () => {
    if (!employee) return
    setResetPasswordError("")

    if (resetPasswordMode === "set" && resetNewPassword !== resetConfirmPassword) {
      setResetPasswordError(t('profile.reset_password_mismatch'))
      return
    }

    setIsResettingPassword(true)
    try {
      const res = await apiClient.adminResetPassword(
        employee.id,
        resetPasswordMode === "set" ? resetNewPassword : undefined,
      )
      if (res.data?.temporaryPassword) {
        setGeneratedTempPassword(res.data.temporaryPassword)
      } else {
        toast.success(t('profile.reset_password_success'))
        closeResetPasswordModal()
      }
    } catch (error) {
      setResetPasswordError(error instanceof Error ? error.message : t('profile.reset_password_mismatch'))
    } finally {
      setIsResettingPassword(false)
    }
  }

  const handleCopyTempPassword = async () => {
    await navigator.clipboard.writeText(generatedTempPassword)
    toast.success(t('profile.reset_password_copied'))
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
  if (error || !employee) return <div className="p-8 text-center text-destructive">{t('profile.load_error')}</div>

  const tenure = employee.hireDate ? calculateTenure(employee.hireDate, t, i18n.language) : 'N/A'

  return (
    <div className="space-y-6">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild><Link href="/employees">{t('employees.title')}</Link></BreadcrumbLink>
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
            <div className="relative group">
              <Avatar className="h-28 w-24 rounded-2xl border-4 border-white/20 shadow-xl overflow-hidden">
                <AvatarImage src={formData.avatarUrl || employee.avatarUrl || employee.avatar || ""} />
                <AvatarFallback className="text-2xl bg-white/10 text-white font-bold">
                  {formData.firstName?.[0] || employee.firstName[0]}{formData.lastName?.[0] || employee.lastName[0]}
                </AvatarFallback>
              </Avatar>
              {isEditing && (
                <label className="absolute inset-0 flex items-center justify-center bg-black/50 text-white rounded-2xl opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity">
                  <Camera className="h-5 w-5" />
                  <input type="file" className="hidden" accept="image/*" onChange={handleAvatarUpload} disabled={uploadingImage} />
                </label>
              )}
            </div>
            <div className="flex-1 text-center md:text-left min-w-0">
               <h1 className="text-3xl font-extrabold truncate">{employee.firstName} {employee.lastName}</h1>
               <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 mt-2">
                 <Badge className="bg-white/20 hover:bg-white/30 text-white border-0">{employee.position?.title || employee.role}</Badge>
                 <Badge className="bg-white/20 hover:bg-white/30 text-white border-0">{employee.department?.name || t('employees.no_department')}</Badge>
                 <div className="flex items-center gap-1.5 text-blue-100 text-sm font-medium ml-2">
                    <Clock className="h-4 w-4" /> {tenure}
                 </div>
               </div>
            </div>
            <div className="flex gap-2">
              {!isEditing ? (
                <Button
                  variant="secondary"
                  className="font-bold shadow-md"
                  onClick={() => setIsEditing(true)}
                  disabled={(!isSelf && !hasPermission('employees:edit')) || (!isSelf && employee?.role === 'ADMIN' && !canManageAdmin)}
                  title={
                    !isSelf && !hasPermission('employees:edit')
                      ? t('profile.no_permission_edit', 'You do not have permission to edit employees')
                      : !isSelf && employee?.role === 'ADMIN' && !canManageAdmin
                        ? t('profile.no_permission_edit_admin', 'You do not have permission to edit an Admin')
                        : undefined
                  }
                >
                  <Edit className="h-4 w-4 mr-2" /> {t('profile.edit_profile')}
                </Button>
              ) : (
                <>
                  <Button variant="outline" className="bg-white/10 hover:bg-white/20 border-white/20 text-white font-bold" onClick={handleCancelEdit}>{t('common.cancel')}</Button>
                  <Button variant="secondary" className="font-bold" onClick={handleSubmit} disabled={updateEmployeeMutation.isPending}>
                    <Save className="h-4 w-4 mr-2" /> {t('common.save')}
                  </Button>
                </>
              )}
              {isAdminOrHR && !isSelf && !isEditing && (
                 <Button variant="outline" className="bg-white/10 hover:bg-white/20 border-white/20 text-white font-bold" onClick={() => setShowResetPasswordModal(true)}>
                   <KeyRound className="h-4 w-4 mr-2" /> {t('profile.reset_password')}
                 </Button>
              )}
              {isAdminOrHR && !isSelf && (employee?.role !== 'ADMIN' || canManageAdmin) && (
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
           <Tabs value={activeTab} onValueChange={setActiveTab} orientation="vertical" className="w-full vertical-tabs">
              <TabsList className="flex flex-col h-auto w-full p-1 bg-muted/50 rounded-xl space-y-1">
                 <TabsTrigger value="personal" className="w-full justify-start gap-2 h-11 px-4 rounded-lg">
                    <User className="h-4 w-4" /> {t('profile.personal_info')}
                 </TabsTrigger>
                 <TabsTrigger value="job" className="w-full justify-start gap-2 h-11 px-4 rounded-lg">
                    <Briefcase className="h-4 w-4" /> {t('profile.job_details')}
                 </TabsTrigger>
                 <TabsTrigger value="onboarding" className="w-full justify-start gap-2 h-11 px-4 rounded-lg">
                    <CheckCircle2 className="h-4 w-4" /> {t('profile.onboarding')}
                 </TabsTrigger>
                 <TabsTrigger value="timeline" className="w-full justify-start gap-2 h-11 px-4 rounded-lg">
                    <TrendingUp className="h-4 w-4" /> {t('profile.timeline')}
                 </TabsTrigger>
                 {(isAdminOrHR || isSelf) && (
                   <TabsTrigger value="financial" className="w-full justify-start gap-2 h-11 px-4 rounded-lg">
                      <DollarSign className="h-4 w-4" /> {t('profile.financials')}
                   </TabsTrigger>
                 )}
                 <TabsTrigger value="documents" className="w-full justify-start gap-2 h-11 px-4 rounded-lg">
                    <FileText className="h-4 w-4" /> {t('profile.documents')}
                 </TabsTrigger>
                 {isAdminOrHR && (
                   <TabsTrigger value="history" className="w-full justify-start gap-2 h-11 px-4 rounded-lg">
                      <HistoryIcon className="h-4 w-4" /> {t('profile.history')}
                   </TabsTrigger>
                 )}
                 {isAdminOrHR && (
                   <TabsTrigger value="attendance" className="w-full justify-start gap-2 h-11 px-4 rounded-lg">
                      <Clock className="h-4 w-4" /> {t('sidebar.attendance', { ns: 'translation' })}
                   </TabsTrigger>
                 )}
                 {isAdminOrHR && (
                   <TabsTrigger value="biometrics" className="w-full justify-start gap-2 h-11 px-4 rounded-lg">
                      <Fingerprint className="h-4 w-4" /> {t('profile.biometrics', 'Biometrics')}
                   </TabsTrigger>
                 )}
                 {isAdminOrHR && (
                   <TabsTrigger value="overrides" className="w-full justify-start gap-2 h-11 px-4 rounded-lg">
                      <KeyRound className="h-4 w-4" /> {t('profile.permissions_overrides', 'Permission Overrides')}
                   </TabsTrigger>
                 )}
              </TabsList>
           </Tabs>

           <Card className="border-0 shadow-md">
             <CardHeader className="pb-2">
               <CardTitle className="text-sm font-bold text-muted-foreground uppercase tracking-widest">{t('profile.reporting_to')}</CardTitle>
             </CardHeader>
              <CardContent>
                 {isEditing && isAdminOrHR ? (
                   <Select value={formData.managerId || 'none'} onValueChange={(value) => handleInputChange('managerId', value)}>
                     <SelectTrigger id="managerId" className="w-full">
                       <SelectValue placeholder={t('profile.select_manager', 'Select Manager')} />
                     </SelectTrigger>
                     <SelectContent>
                       <SelectItem value="none">{t('profile.no_manager', 'None (Top Level)')}</SelectItem>
                       {managers
                         .filter((m: any) => m.id !== employee.id)
                         .map((manager: any) => (
                           <SelectItem key={manager.id} value={manager.id}>
                             {manager.firstName} {manager.lastName}
                           </SelectItem>
                         ))}
                     </SelectContent>
                   </Select>
                 ) : employee.manager ? (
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
                   <p className="text-xs text-muted-foreground italic">{t('profile.no_manager')}</p>
                 )}
              </CardContent>
           </Card>
        </div>

        <div className="lg:col-span-3">
          <Tabs value={activeTab} className="w-full m-0">
            <TabsContent value="personal" className="mt-0 space-y-6">
               <Card className="border-0 shadow-md">
                 <CardHeader className="border-b bg-muted/20">
                    <CardTitle>{t('profile.personal_info')}</CardTitle>
                    <CardDescription>{t('profile.personal_info_desc')}</CardDescription>
                 </CardHeader>
                 <CardContent className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                       <div className="space-y-6">
                          <DataField label={t('profile.first_name')} value={formData.firstName} editing={isEditing} field="firstName" onChange={handleInputChange} error={errors.firstName} />
                          <DataField label={t('profile.last_name')} value={formData.lastName} editing={isEditing} field="lastName" onChange={handleInputChange} error={errors.lastName} />
                          <DataField label={t('profile.email')} value={formData.email} editing={isEditing && isAdminOrHR} field="email" onChange={handleInputChange} type="email" error={errors.email} />
                          <DataField label={t('profile.phone')} value={formData.phone} editing={isEditing} field="phone" onChange={handleInputChange} type="tel" error={errors.phone} />
                       </div>
                       <div className="space-y-6">
                          <DataField label={t('profile.dob')} value={formData.dateOfBirth} editing={isEditing} field="dateOfBirth" onChange={handleInputChange} type="date" />
                          <DataField label={t('profile.address')} value={formData.address} editing={isEditing} field="address" onChange={handleInputChange} />
                          <div className="grid grid-cols-2 gap-4">
                             <DataField label={t('profile.city')} value={formData.city} editing={isEditing} field="city" onChange={handleInputChange} />
                             <DataField label={t('profile.country')} value={formData.country} editing={isEditing} field="country" onChange={handleInputChange} />
                          </div>
                       </div>
                    </div>
                 </CardContent>
               </Card>

               <Card className="border-0 shadow-md">
                 <CardHeader className="border-b bg-muted/20">
                    <CardTitle>{t('profile.emergency_contacts')}</CardTitle>
                 </CardHeader>
                 <CardContent className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                       <DataField label={t('profile.contact_name')} value={formData.emergencyContactName} editing={isEditing} field="emergencyContactName" onChange={handleInputChange} />
                       <div className="grid grid-cols-2 gap-4">
                          <DataField label={t('profile.phone')} value={formData.emergencyContactPhone} editing={isEditing} field="emergencyContactPhone" onChange={handleInputChange} />
                          <DataField label={t('profile.relation')} value={formData.emergencyContactRelation} editing={isEditing} field="emergencyContactRelation" onChange={handleInputChange} />
                       </div>
                    </div>
                 </CardContent>
               </Card>
            </TabsContent>

            <TabsContent value="job" className="mt-0 space-y-6">
               <Card className="border-0 shadow-md">
                 <CardHeader className="border-b bg-muted/20">
                    <CardTitle>{t('profile.job_details')}</CardTitle>
                    <CardDescription>{t('profile.personal_info_desc')}</CardDescription>
                 </CardHeader>
                 <CardContent className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                       <div className="space-y-6">
                          <div className="space-y-2">
                             <Label className="text-xs font-bold uppercase text-muted-foreground">{t('employees.department')}</Label>
                             {isEditing && canEditSensitive ? (
                               <Select value={formData.departmentId || ''} onValueChange={(v) => {
                                  handleInputChange('departmentId', v)
                                  handleInputChange('positionId', '')
                               }}>
                                  <SelectTrigger><SelectValue placeholder={t('employees.select_department', 'Select department')} /></SelectTrigger>
                                  <SelectContent>
                                     {departments.map((d: any) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                                  </SelectContent>
                               </Select>
                             ) : (
                               <p className="text-sm font-bold flex items-center gap-2"><Building className="h-4 w-4 text-blue-500" /> {employee.department?.name || '—'}</p>
                             )}
                          </div>
                          <div className="space-y-2">
                             <Label className="text-xs font-bold uppercase text-muted-foreground">{t('employees.position')}</Label>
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
                             <Label className="text-xs font-bold uppercase text-muted-foreground">{t('employees.role')}</Label>
                             {isEditing && canEditSensitive && (currentUser?.role === 'ADMIN' || canManageAdmin) ? (
                                <Select value={formData.role} onValueChange={(v) => handleInputChange('role', v)}>
                                   <SelectTrigger><SelectValue /></SelectTrigger>
                                   <SelectContent>
                                      {canManageAdmin && <SelectItem key="ADMIN" value="ADMIN">ADMIN</SelectItem>}
                                      {['MANAGER', 'HR', 'EMPLOYEE'].map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                                   </SelectContent>
                                </Select>
                             ) : (
                               <Badge className={getRoleBadgeColor(employee.role)}>{employee.role}</Badge>
                             )}
                          </div>
                       </div>
                       <div className="space-y-6">
                          <DataField label={t('employees.hire_date')} value={formData.hireDate} editing={isEditing && canEditSensitive} field="hireDate" onChange={handleInputChange} type="date" />
                          <DataField label={t('profile.probation_end')} value={formData.probationEndDate} editing={isEditing && canEditSensitive} field="probationEndDate" onChange={handleInputChange} type="date" />
                          <DataField label={t('profile.contract_end')} value={formData.contractEndDate} editing={isEditing && canEditSensitive} field="contractEndDate" onChange={handleInputChange} type="date" />
                          <div className="space-y-2">
                             <Label className="text-xs font-bold uppercase text-muted-foreground">{t('profile.employment_type')}</Label>
                             {isEditing && canEditSensitive ? (
                                <Select value={formData.employmentType} onValueChange={(v) => handleInputChange('employmentType', v)}>
                                   <SelectTrigger><SelectValue /></SelectTrigger>
                                   <SelectContent>
                                      {['FULL_TIME', 'PART_TIME', 'CONTRACTOR', 'INTERN'].map(t => <SelectItem key={t} value={t}>{t.replace('_', ' ')}</SelectItem>)}
                                   </SelectContent>
                                </Select>
                             ) : (
                               <p className="text-sm font-medium">{(formData.employmentType || employee.employmentType || 'FULL_TIME').replace('_', ' ')}</p>
                             )}
                          </div>
                          <div className="space-y-2">
                             <Label className="text-xs font-bold uppercase text-muted-foreground">{t('profile.account_status')}</Label>
                             {isEditing && canEditSensitive ? (
                                <div className="flex items-center gap-3 h-10 px-3 rounded-lg border border-input bg-surface-sunken">
                                   <Switch checked={formData.isActive} onCheckedChange={(v) => handleInputChange('isActive', v)} />
                                   <span className="text-xs font-bold">{formData.isActive ? t('employees.active') : t('employees.inactive')}</span>
                                </div>
                             ) : (
                               <Badge className={employee.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}>{employee.isActive ? t('employees.active') : t('employees.inactive')}</Badge>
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
                     <CardTitle>{t('profile.onboarding_progress')}</CardTitle>
                     <CardDescription>{t('profile.onboarding_desc')}</CardDescription>
                  </CardHeader>
                  <CardContent className="p-6">
                    {onboardingLoading ? (
                       <TableSkeleton rows={3} />
                    ) : onboardingProcess ? (
                       <div className="space-y-8">
                          <div className="space-y-2">
                             <div className="flex justify-between text-sm font-bold">
                                <span>{t('profile.overall_completion')}</span>
                                <span>{Math.round((onboardingProcess.tasks.filter((t:any) => t.completedAt).length / onboardingProcess.tasks.length) * 100)}%</span>
                             </div>
                             <Progress value={(onboardingProcess.tasks.filter((t:any) => t.completedAt).length / onboardingProcess.tasks.length) * 100} className="h-3" />
                          </div>
                          <div className="rounded-md border">
                             <Table>
                                <TableHeader>
                                   <TableRow>
                                      <TableHead>{t('profile.task')}</TableHead>
                                      <TableHead>{t('profile.category')}</TableHead>
                                      <TableHead>{t('employees.status')}</TableHead>
                                   </TableRow>
                                </TableHeader>
                                <TableBody>
                                   {onboardingProcess.tasks.map((task: any) => (
                                      <TableRow key={task.id}>
                                         <TableCell className="font-medium">{task.title}</TableCell>
                                         <TableCell><Badge variant="outline">{task.category}</Badge></TableCell>
                                         <TableCell>
                                            {task.completedAt ? (
                                               <Badge className="bg-green-100 text-green-700 border-green-200">{t('profile.completed')}</Badge>
                                            ) : (
                                               <Badge variant="secondary">{t('profile.pending')}</Badge>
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
                          <p className="text-muted-foreground font-medium">{t('profile.no_onboarding')}</p>
                       </div>
                    )}
                  </CardContent>
               </Card>
            </TabsContent>

            <TabsContent value="timeline" className="mt-0">
               <Card className="border-0 shadow-md">
                  <CardHeader className="bg-muted/20 border-b">
                     <CardTitle>{t('profile.career_timeline')}</CardTitle>
                     <CardDescription>{t('profile.timeline_desc')}</CardDescription>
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
                    <CardTitle>{t('profile.financial_summary')}</CardTitle>
                    <CardDescription>{t('profile.financial_desc')}</CardDescription>
                 </CardHeader>
                 <CardContent className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                       <Card className="bg-primary/5 border-primary/10 shadow-none">
                          <CardContent className="p-4 flex items-center justify-between">
                             <div>
                                <p className="text-[10px] font-black uppercase text-primary/60 tracking-widest">{t('profile.annual_gross')}</p>
                                <p className="text-2xl font-black text-primary">{currencySymbol}{(Number(formData.salary) * 12).toLocaleString()}</p>
                             </div>
                             <TrendingUp className="h-8 w-8 text-primary/20" />
                          </CardContent>
                       </Card>
                       <Card className="bg-green-50 border-green-100 shadow-none">
                          <CardContent className="p-4 flex items-center justify-between">
                             <div>
                                <p className="text-[10px] font-black uppercase text-green-600/60 tracking-widest">{t('profile.monthly_net')}</p>
                                <p className="text-2xl font-black text-green-600">{currencySymbol}{Number(formData.salary).toLocaleString()}</p>
                             </div>
                             <DollarSign className="h-8 w-8 text-green-200" />
                          </CardContent>
                       </Card>
                    </div>

                    <div className="space-y-6">
                       <DataField label={t('profile.basic_salary')} value={formData.basicSalary} editing={isEditing && canEditSensitive} field="basicSalary" onChange={handleInputChange} type="number" />

                       <div className="space-y-2">
                          <Label className="text-xs font-bold uppercase text-muted-foreground tracking-widest">{t('profile.currency', 'Currency')}</Label>
                          {isEditing && canEditSensitive ? (
                            <Select value={formData.currencyId || ''} onValueChange={(value) => handleInputChange('currencyId', value)}>
                              <SelectTrigger>
                                <SelectValue placeholder={t('profile.select_currency', 'Select currency')} />
                              </SelectTrigger>
                              <SelectContent>
                                {currencies.map((c) => (
                                  <SelectItem key={c.id} value={c.id}>
                                    {c.code} — {c.name} ({c.symbol})
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          ) : (
                            <p className="text-sm font-medium">
                              {employee.currencyRef
                                ? `${employee.currencyRef.code} — ${employee.currencyRef.name} (${employee.currencyRef.symbol})`
                                : (employee.currency || '—')}
                            </p>
                          )}
                       </div>

                       <div className="space-y-4">
                          <div className="flex items-center justify-between">
                             <Label className="text-xs font-bold uppercase text-muted-foreground tracking-widest">{t('profile.allowances')}</Label>
                             {isEditing && canEditSensitive && (
                               <Button variant="ghost" size="sm" className="h-7 text-xs text-primary" onClick={() => handleAllowanceChange(formData.allowances?.length || 0, 'name', '')}>
                                  <Plus className="h-3 w-3 mr-1" /> {t('profile.add_component')}
                               </Button>
                             )}
                             </div>
                             <div className="space-y-2">
                                {(formData.allowances || []).map((a: any, i: number) => (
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
                                       <span className="text-sm font-bold">{currencySymbol}{Number(a.amount).toLocaleString()}</span>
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
                    <CardTitle className="text-base flex items-center gap-2"><HistoryIcon className="h-4 w-4" /> {t('profile.salary_revision_history')}</CardTitle>
                 </CardHeader>
                 <CardContent className="p-0 border-t">
                    <Table>
                       <TableHeader>
                          <TableRow className="bg-muted/30">
                             <TableHead className="text-[10px] uppercase font-black">{t('common.date') || 'Date'}</TableHead>
                             <TableHead className="text-[10px] uppercase font-black">{t('profile.previous')}</TableHead>
                             <TableHead className="text-[10px] uppercase font-black">{t('profile.new_salary')}</TableHead>
                             <TableHead className="text-[10px] uppercase font-black text-right">{t('profile.reason')}</TableHead>
                          </TableRow>
                       </TableHeader>
                       <TableBody>
                          {salaryRevisions.map(r => (
                            <TableRow key={r.id}>
                               <TableCell className="text-sm font-medium">{new Date(r.effectiveDate).toLocaleDateString()}</TableCell>
                               <TableCell className="text-sm">{currencySymbol}{Number(r.previousSalary).toLocaleString()}</TableCell>
                               <TableCell className="text-sm font-bold text-primary">{currencySymbol}{Number(r.newSalary).toLocaleString()}</TableCell>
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
                        <CardTitle>{t('profile.personnel_file')}</CardTitle>
                        <CardDescription>{t('profile.personnel_file_desc')}</CardDescription>
                     </div>
                     <div className="relative">
                        <Input type="file" className="hidden" id="doc-upload" onChange={handleFileUpload} disabled={isUploading} />
                        <Button variant="outline" size="sm" asChild disabled={isUploading}>
                           <label htmlFor="doc-upload" className="cursor-pointer flex items-center">
                              {isUploading ? <RefreshCw className="h-3.5 w-3.5 mr-2 animate-spin" /> : <Plus className="h-3.5 w-3.5 mr-2" />}
                              {t('profile.upload')}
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
                                <TableHead>{t('profile.doc_name')}</TableHead>
                                <TableHead>{t('profile.category')}</TableHead>
                                <TableHead>{t('profile.uploaded')}</TableHead>
                                <TableHead className="text-right">{t('employees.actions')}</TableHead>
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
                          <p className="text-muted-foreground font-medium">{t('profile.empty_vault')}</p>
                       </div>
                    )}
                  </CardContent>
               </Card>
            </TabsContent>

            <TabsContent value="history" className="mt-0">
               <Card className="border-0 shadow-md">
                  <CardHeader className="bg-muted/20 border-b">
                     <CardTitle>{t('profile.disciplinary_incidents')}</CardTitle>
                     <CardDescription>{t('profile.disciplinary_desc')}</CardDescription>
                  </CardHeader>
                  <CardContent className="p-0">
                     <Table>
                        <TableHeader>
                           <TableRow className="bg-muted/30">
                              <TableHead className="text-[10px] uppercase font-black">{t('common.date') || 'Date'}</TableHead>
                              <TableHead className="text-[10px] uppercase font-black">{t('profile.type') || 'Type'}</TableHead>
                              <TableHead className="text-[10px] uppercase font-black">{t('common.description') || 'Description'}</TableHead>
                              <TableHead className="text-[10px] uppercase font-black text-right">{t('profile.action')}</TableHead>
                           </TableRow>
                        </TableHeader>
                        <TableBody>
                           {disciplinaryActions.map((d: any) => (
                             <TableRow key={d.id}>
                                <TableCell className="text-sm font-medium">{new Date(d.actionDate).toLocaleDateString()}</TableCell>
                                <TableCell><Badge variant="outline" className="text-[10px] font-bold">{d.type}</Badge></TableCell>
                                <TableCell className="text-sm text-muted-foreground truncate max-w-[300px]">{d.description}</TableCell>
                                <TableCell className="text-right">
                                   <Button variant="ghost" size="sm" className="h-8 text-xs">{t('profile.view_details')}</Button>
                                </TableCell>
                             </TableRow>
                           ))}
                           {disciplinaryActions.length === 0 && (
                             <TableRow>
                                <TableCell colSpan={4} className="py-12 text-center text-muted-foreground italic">{t('profile.no_disciplinary')}</TableCell>
                             </TableRow>
                           )}
                        </TableBody>
                     </Table>
                  </CardContent>
               </Card>
            </TabsContent>

            {isAdminOrHR && (
              <TabsContent value="attendance" className="mt-0">
                <EmployeeAttendanceTab employeeId={employeeId} />
              </TabsContent>
            )}
            {isAdminOrHR && (
              <TabsContent value="biometrics" className="mt-0">
                <EmployeeBiometricsTab employeeId={employeeId} />
              </TabsContent>
            )}
            {isAdminOrHR && (
              <TabsContent value="overrides" className="mt-0">
                <EmployeeOverridesTab employeeId={employeeId} />
              </TabsContent>
            )}
          </Tabs>
        </div>
      </div>

      <AlertDialog open={showDeleteModal} onOpenChange={setShowDeleteModal}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('profile.archive_record_title')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('profile.archive_record_desc')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <Button variant="destructive" onClick={handleDeleteEmployee}>{t('profile.archive_record_button')}</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={showResetPasswordModal} onOpenChange={(open) => { if (!open) closeResetPasswordModal() }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('profile.reset_password_title')}</DialogTitle>
            <DialogDescription>{t('profile.reset_password_desc')}</DialogDescription>
          </DialogHeader>

          {generatedTempPassword ? (
            <div className="flex flex-col gap-5 pt-2">
              <div className="space-y-2">
                <Label>{t('profile.reset_password_temp_password_label')}</Label>
                <div className="flex items-center gap-2">
                  <Input readOnly value={generatedTempPassword} className="font-mono" />
                  <Button type="button" variant="outline" size="icon" onClick={handleCopyTempPassword}>
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <DialogFooter>
                <Button onClick={() => { toast.success(t('profile.reset_password_success')); closeResetPasswordModal() }}>
                  {t('common.close')}
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); handleResetPassword() }} className="flex flex-col gap-5 pt-2">
              <div className="flex flex-col sm:flex-row gap-3">
                <Button
                  type="button"
                  variant={resetPasswordMode === "generate" ? "default" : "outline"}
                  className="flex-1"
                  onClick={() => setResetPasswordMode("generate")}
                >
                  {t('profile.reset_password_generate')}
                </Button>
                <Button
                  type="button"
                  variant={resetPasswordMode === "set" ? "default" : "outline"}
                  className="flex-1"
                  onClick={() => setResetPasswordMode("set")}
                >
                  {t('profile.reset_password_set')}
                </Button>
              </div>

              {resetPasswordMode === "set" && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="resetNewPassword">{t('profile.reset_password_new_label')}</Label>
                    <div className="relative">
                      <Input
                        id="resetNewPassword"
                        type={showResetNewPassword ? "text" : "password"}
                        required
                        minLength={8}
                        value={resetNewPassword}
                        onChange={(e) => setResetNewPassword(e.target.value)}
                        disabled={isResettingPassword}
                        className="pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowResetNewPassword(!showResetNewPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors duration-200 focus:outline-none"
                        aria-label={showResetNewPassword ? "Hide password" : "Show password"}
                      >
                        {showResetNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="resetConfirmPassword">{t('profile.reset_password_confirm_label')}</Label>
                    <div className="relative">
                      <Input
                        id="resetConfirmPassword"
                        type={showResetConfirmPassword ? "text" : "password"}
                        required
                        minLength={8}
                        value={resetConfirmPassword}
                        onChange={(e) => setResetConfirmPassword(e.target.value)}
                        disabled={isResettingPassword}
                        className="pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowResetConfirmPassword(!showResetConfirmPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors duration-200 focus:outline-none"
                        aria-label={showResetConfirmPassword ? "Hide password" : "Show password"}
                      >
                        {showResetConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {resetPasswordsMatch && (
                      <p className="flex items-center gap-1.5 text-sm font-medium text-emerald-600">
                        <CheckCircle2 className="h-4 w-4" /> {t('profile.reset_password_match')}
                      </p>
                    )}
                    {resetPasswordsMismatch && (
                      <p className="flex items-center gap-1.5 text-sm font-medium text-destructive">
                        <XCircle className="h-4 w-4" /> {t('profile.reset_password_mismatch')}
                      </p>
                    )}
                  </div>
                </>
              )}

              {resetPasswordError && (
                <p className="text-sm text-destructive">{resetPasswordError}</p>
              )}

              <DialogFooter>
                <Button type="button" variant="outline" onClick={closeResetPasswordModal} disabled={isResettingPassword}>
                  {t('common.cancel')}
                </Button>
                <Button type="submit" disabled={isResetPasswordSubmitDisabled}>
                  {isResettingPassword ? (
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4 mr-2" />
                  )}
                  {t('profile.reset_password')}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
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

function EmployeeAttendanceTab({ employeeId }: { employeeId: string }) {
  const { t } = useTranslation()
  const [dateRange, setDateRange] = useState("month")
  const [page, setPage] = useState(1)

  const today = new Date()
  const formatDate = (d: Date) => d.toISOString().split('T')[0]!

  const getRange = () => {
    switch (dateRange) {
      case "week": {
        const s = new Date(today); s.setDate(s.getDate() - 7)
        return { dateFrom: formatDate(s), dateTo: formatDate(today) }
      }
      case "month":
        return { dateFrom: formatDate(new Date(today.getFullYear(), today.getMonth(), 1)), dateTo: formatDate(today) }
      case "quarter":
        return { dateFrom: formatDate(new Date(today.getFullYear(), Math.floor(today.getMonth() / 3) * 3, 1)), dateTo: formatDate(today) }
      default:
        return {}
    }
  }

  const { data: records, isLoading, refetch } = useUserAttendanceRecords(employeeId, { page, limit: 20, ...getRange() })

  const statusColor: Record<string, string> = {
    PRESENT: "bg-green-100 text-green-800",
    LATE: "bg-yellow-100 text-yellow-800",
    ABSENT: "bg-red-100 text-red-800",
    HALF_DAY: "bg-blue-100 text-blue-800",
  }

  const formatTime = (v?: string | null) =>
    v ? new Date(v).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"

  return (
    <Card className="border-0 shadow-md">
      <CardHeader className="bg-muted/20 border-b flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2"><Clock className="h-4 w-4" /> {t('sidebar.attendance', { ns: 'translation' })}</CardTitle>
          <CardDescription>{t('attendance.records_for_employee', 'Attendance history for this employee')}</CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Select value={dateRange} onValueChange={(v) => { setDateRange(v); setPage(1) }}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="week">{t('attendance.filters.week', 'Last 7 days')}</SelectItem>
              <SelectItem value="month">{t('attendance.filters.month', 'This month')}</SelectItem>
              <SelectItem value="quarter">{t('attendance.filters.quarter', 'This quarter')}</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" onClick={() => void refetch()} disabled={isLoading}>
            <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {isLoading ? (
          <div className="py-12 text-center">
            <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">{t('common.loading', 'Loading...')}</p>
          </div>
        ) : !records?.length ? (
          <div className="py-12 text-center">
            <Calendar className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-40" />
            <p className="text-sm text-muted-foreground italic">{t('attendance.no_records', 'No attendance records found')}</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30">
                <TableHead className="text-[10px] uppercase font-black">{t('common.date', 'Date')}</TableHead>
                <TableHead className="text-[10px] uppercase font-black">{t('attendance.check_in', 'Check In')}</TableHead>
                <TableHead className="text-[10px] uppercase font-black">{t('attendance.check_out', 'Check Out')}</TableHead>
                <TableHead className="text-[10px] uppercase font-black">{t('attendance.status', 'Status')}</TableHead>
                <TableHead className="text-[10px] uppercase font-black">{t('attendance.source', 'Source')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {records.map((r: any) => (
                <TableRow key={r.id}>
                  <TableCell className="text-sm font-medium">
                    {new Date(r.date).toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
                  </TableCell>
                  <TableCell className="text-sm">{formatTime(r.checkIn)}</TableCell>
                  <TableCell className="text-sm">{formatTime(r.checkOut)}</TableCell>
                  <TableCell>
                    <Badge className={`text-[10px] font-bold ${statusColor[r.status] ?? 'bg-muted text-muted-foreground'}`}>
                      {r.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{r.source ?? '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}

function calculateTenure(hireDate: string, t: any, language?: string) {
  const hire = new Date(hireDate)
  const now = new Date()
  const diffTime = Math.abs(now.getTime() - hire.getTime())
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  const years = Math.floor(diffDays / 365)
  const months = Math.floor((diffDays % 365) / 30)
  const lang = (language || 'en').split('-')[0]
  // Plural suffixes for the {{years_plural}}/{{months_plural}} placeholders in the i18n strings.
  // Years pluralize with "s" in en/fr/es; Spanish months ("mes" → "meses") use "es".
  const years_plural = years === 1 ? '' : 's'
  const months_plural = months === 1 ? '' : lang === 'es' ? 'es' : 's'
  if (years > 0) return t('profile.tenure_years_months', { years, months, years_plural, months_plural })
  return t('profile.tenure_months', { months, months_plural })
}

function EmployeeBiometricsTab({ employeeId }: { employeeId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { data: employee } = useEmployee(employeeId)
  const [inputPin, setInputPin] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (employee?.biometricId) {
      setInputPin(employee.biometricId)
    } else {
      setInputPin("")
    }
  }, [employee])

  const handleLink = async () => {
    if (!inputPin.trim()) {
      toast.error(t('biometrics.pin_required', 'Device PIN is required'))
      return
    }
    setSaving(true)
    try {
      const res = await apiClient.linkBiometricEmployee(employeeId, inputPin.trim())
      if (res.success) {
        toast.success(t('biometrics.link_success', 'Employee linked successfully'))
        void queryClient.invalidateQueries({ queryKey: ['employees', 'detail', employeeId] })
        void queryClient.invalidateQueries({ queryKey: ['employees', 'list'] })
        void queryClient.invalidateQueries({ queryKey: ['employees', 'rollup'] })
      } else {
        toast.error(res.message || t('biometrics.link_failed', 'Failed to link employee'))
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('common.unexpected_error'))
    } finally {
      setSaving(false)
    }
  }

  const handleUnlink = async () => {
    setSaving(true)
    try {
      const res = await apiClient.unlinkBiometricEmployee(employeeId)
      if (res.success) {
        toast.success(t('biometrics.unlink_success', 'Employee unlinked successfully'))
        setInputPin("")
        void queryClient.invalidateQueries({ queryKey: ['employees', 'detail', employeeId] })
        void queryClient.invalidateQueries({ queryKey: ['employees', 'list'] })
        void queryClient.invalidateQueries({ queryKey: ['employees', 'rollup'] })
      } else {
        toast.error(res.message || t('biometrics.unlink_failed', 'Failed to unlink employee'))
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('common.unexpected_error'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="border-0 shadow-md">
      <CardHeader className="bg-muted/20 border-b">
        <CardTitle className="flex items-center gap-2">
          <Fingerprint className="h-5 w-5 text-primary" />
          {t('biometrics.title', 'Biometric Device Configuration')}
        </CardTitle>
        <CardDescription>
          {t('biometrics.desc', 'Map this employee to their biometric device user account using their device PIN ID.')}
        </CardDescription>
      </CardHeader>
      <CardContent className="p-6 space-y-6">
        <div className="space-y-4 max-w-md">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase text-muted-foreground">{t('biometrics.status_label', 'Status')}:</span>
            {employee?.biometricId ? (
              <Badge className="bg-green-100 text-green-800 hover:bg-green-100 dark:bg-green-900/30 dark:text-green-400">
                {t('biometrics.status_linked', 'Linked')}
              </Badge>
            ) : (
              <Badge variant="outline" className="text-muted-foreground border-dashed">
                {t('biometrics.status_unlinked', 'Not Linked')}
              </Badge>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="biometric-pin-input" className="text-xs font-bold uppercase text-muted-foreground">
              {t('biometrics.pin_label', 'Biometric Device PIN (User ID)')}
            </Label>
            <div className="flex gap-2">
              <Input
                id="biometric-pin-input"
                type="text"
                placeholder={t('biometrics.pin_placeholder', 'e.g. 13')}
                value={inputPin}
                onChange={(e) => setInputPin(e.target.value)}
                disabled={saving}
                className="font-mono text-sm max-w-[200px]"
              />
              {employee?.biometricId && inputPin === employee.biometricId ? (
                <Button
                  variant="destructive"
                  onClick={handleUnlink}
                  disabled={saving}
                  className="gap-2"
                >
                  <UserX className="h-4 w-4" />
                  {t('biometrics.unlink_btn', 'Unlink')}
                </Button>
              ) : (
                <Button
                  onClick={handleLink}
                  disabled={saving || !inputPin.trim()}
                  className="gap-2"
                >
                  <Save className="h-4 w-4" />
                  {employee?.biometricId ? t('biometrics.update_link_btn', 'Update Link') : t('biometrics.link_btn', 'Link Employee')}
                </Button>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
