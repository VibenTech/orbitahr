"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Combobox, ComboboxOption } from "@/components/ui/combobox"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ArrowLeft, Save, User, Building, MapPin, Users, ChevronRight, ChevronLeft, DollarSign, Clock, RefreshCw, Plus, Trash2, Eye, EyeOff, Camera } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { apiClient } from "@/lib/api"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { useCreateEmployee, useEmployeeDepartments, useEmployeePositionsByDepartment, useEmployeeManagers } from "@/lib/hooks/use-employees"
import { useCurrencies } from "@/lib/hooks/use-currencies"
import type { UserRole } from "@/lib/role-utils"
import { getRoleDisplayName } from "@/lib/role-utils"
import { useUser } from "@/lib/stores/auth-store"
import { toast } from "sonner"
import { useTranslation } from "react-i18next"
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

const employeeSchema = z.object({
  firstName: requiredText("First name", LIMITS.NAME),
  lastName: requiredText("Last name", LIMITS.NAME),
  email: emailField(),
  phone: z
    .string()
    .trim()
    .min(1, "Phone is required")
    .max(LIMITS.PHONE, `Phone must be at most ${LIMITS.PHONE} characters`)
    .regex(/^\+?[\d\s\-()\.]{7,20}$/, "Enter a valid phone number (e.g. +1 234 567 8900)"),
  dateOfBirth: requiredText("Date of birth", LIMITS.TINY),
  address: requiredLongText("Address", LIMITS.MEDIUM),
  city: requiredText("City", LIMITS.SHORT),
  country: requiredText("Country", LIMITS.SHORT),
  role: requiredText("Role", LIMITS.TINY),
  departmentId: requiredText("Department", LIMITS.SHORT),
  positionId: optionalText("Position", LIMITS.SHORT),
  managerId: optionalText("Manager", LIMITS.SHORT),
  employmentType: requiredText("Employment type", LIMITS.TINY),
  hireDate: requiredText("Hire date", LIMITS.TINY),
  jobType: requiredText("Job type", LIMITS.TINY),
  workingHours: z
    .number({ invalid_type_error: "Working hours is required" })
    .min(1, "Working hours is required and must be greater than 0")
    .max(168, "Working hours must be at most 168"),
  basicSalary: z
    .number({ invalid_type_error: "Basic salary is required" })
    .gt(0, "Basic salary is required and must be greater than 0")
    .max(LIMITS.MONEY_MAX, "Basic salary is too large"),
  allowances: z
    .array(
      z.object({
        name: requiredText("Allowance name", LIMITS.NAME),
        amount: z
          .number({ invalid_type_error: "Allowance amount must be a number" })
          .min(0, "Allowance amount cannot be negative")
          .max(LIMITS.MONEY_MAX, "Allowance amount is too large"),
      }),
    )
    .max(50, "At most 50 allowances are allowed"),
  notes: optionalLongText("Notes", LIMITS.LONG),
  password: z
    .string()
    .trim()
    .max(LIMITS.PASSWORD_MAX, `Password must be at most ${LIMITS.PASSWORD_MAX} characters`)
    .refine((v) => v === "" || v.length >= LIMITS.PASSWORD_MIN, {
      message: "Password must be at least 8 characters, or leave blank to auto-generate",
    }),
})

const STEP_FIELDS = {
  1: ["firstName", "lastName", "email", "phone", "dateOfBirth", "address", "city", "country"],
  2: ["role", "departmentId", "positionId", "managerId", "employmentType", "hireDate", "jobType", "workingHours"],
  3: ["basicSalary", "allowances"],
  4: ["password", "notes"],
} as const

interface FormData {
  // Basic Info
  firstName: string
  lastName: string
  email: string
  phone: string
  dateOfBirth: string
  
  // Employment
  role: string
  departmentId: string
  positionId: string
  managerId: string
  hireDate: string
  jobType: string
  employmentType: string
  workingHours: number
  
  // Address
  address: string
  city: string
  country: string
  
  // Salary
  basicSalary: number
  salary: number
  currencyId: string
  allowances: Array<{
    id: string
    name: string
    amount: number
  }>
  
  // Additional
  notes: string
  password: string
  avatarUrl: string
}

const initialFormData: FormData = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  dateOfBirth: "",
  role: "EMPLOYEE",
  departmentId: "",
  positionId: "",
  managerId: "none",
  hireDate: new Date().toISOString().split('T')[0],
    jobType: "ONSITE",
    employmentType: "FULL_TIME",
    workingHours: 40,
  address: "",
  city: "",
  country: "",
  basicSalary: 0,
  salary: 0,
  currencyId: "",
  allowances: [],
  notes: "",
  password: "",
  avatarUrl: ""
}

export default function NewEmployeePage() {
  const { t } = useTranslation()
  const router = useRouter()
  const currentUser = useUser()
  const canManageAdmin = currentUser?.role === 'ADMIN' || currentUser?.isSuperAdmin || (currentUser?.permissions?.includes('manage_admin_users') ?? false)

  const [currentStep, setCurrentStep] = useState(1)
  const [formData, setFormData] = useState<FormData>(initialFormData)
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({})
  const [showPassword, setShowPassword] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
      handleInputChange('avatarUrl', res.data.url)
    } catch (err) {
      toast.dismiss(loadingToast)
      toast.error(err instanceof Error ? err.message : t('profile.upload_failed', 'Upload failed'))
    } finally {
      setUploadingImage(false)
    }
  }

  // React Query hooks
  const createEmployeeMutation = useCreateEmployee()
  const { data: departments = [], isLoading: departmentsLoading } = useEmployeeDepartments()
  const { data: positions = [], isLoading: positionsLoading } = useEmployeePositionsByDepartment(formData.departmentId)
  const { data: managers = [], isLoading: managersLoading } = useEmployeeManagers()
  const { data: currencies = [], isLoading: currenciesLoading } = useCurrencies(true)

  // Default to the company's default currency once the enabled list loads
  useEffect(() => {
    if (!formData.currencyId && currencies.length > 0) {
      const def = currencies.find((c) => c.isDefault) ?? currencies[0]
      if (def) setFormData((prev) => ({ ...prev, currencyId: def.id }))
    }
  }, [currencies, formData.currencyId])

  // Symbol of the currency selected for this employee (falls back to $)
  const currencySymbol = currencies.find((c) => c.id === formData.currencyId)?.symbol ?? "$"

  const totalSteps = 4
  const stepLabels = [
    t("employeesNew.steps.basic"),
    t("employeesNew.steps.employment"),
    t("employeesNew.steps.salary"),
    t("employeesNew.steps.review"),
  ]

  // Calculate total salary
  const calculateTotalSalary = () => {
    const allowancesTotal = formData.allowances.reduce((sum, allowance) => sum + (Number(allowance.amount) || 0), 0)
    return (Number(formData.basicSalary) || 0) + allowancesTotal
  }

  const handleInputChange = (field: keyof FormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }))
    }
    
    // Reset position when department changes
    if (field === 'departmentId') {
      setFormData(prev => ({ ...prev, positionId: '' }))
    }
  }

  const handleAllowanceChange = (index: number, field: 'name' | 'amount', value: string | number) => {
    const newAllowances = [...formData.allowances]
    newAllowances[index] = { ...newAllowances[index], [field]: value }
    setFormData(prev => ({ ...prev, allowances: newAllowances }))
  }

  const addAllowance = () => {
    setFormData(prev => ({
      ...prev,
      allowances: [
        ...prev.allowances,
        { id: crypto.randomUUID(), name: "", amount: 0 },
      ],
    }))
  }

  const removeAllowance = (index: number) => {
    setFormData(prev => ({
      ...prev,
      allowances: prev.allowances.filter((_, i) => i !== index)
    }))
  }

  const validateStep = (step: number): boolean => {
    const fields = STEP_FIELDS[step as keyof typeof STEP_FIELDS] ?? []
    const mask = Object.fromEntries(fields.map((f) => [f, true]))
    const stepSchema = employeeSchema.pick(mask as Parameters<typeof employeeSchema.pick>[0])
    const { success, errors: fieldErrors } = validateForm(stepSchema, formData)

    const newErrors: Partial<Record<keyof FormData, string>> = {}
    for (const [key, msg] of Object.entries(fieldErrors)) {
      const topKey = key.split(".")[0] as keyof FormData
      if (!newErrors[topKey]) newErrors[topKey] = msg
    }

    setErrors(newErrors)
    return success
  }

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep(prev => Math.min(prev + 1, totalSteps))
    }
  }

  const handlePrevious = () => {
    setCurrentStep(prev => Math.max(prev - 1, 1))
  }

  const handleSubmit = async () => {
    const step1Valid = validateStep(1)
    const step2Valid = validateStep(2)
    const step3Valid = validateStep(3)
    if (!step1Valid) { setCurrentStep(1); return }
    if (!step2Valid) { setCurrentStep(2); return }
    if (!step3Valid) { setCurrentStep(3); return }
    const step4Valid = validateStep(4)
    if (!step4Valid) { setCurrentStep(4); return }

    try {
      const employeeData = {
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        phone: formData.phone,
        dateOfBirth: formData.dateOfBirth || undefined,
        role: formData.role as UserRole,
        departmentId: formData.departmentId || undefined,
        positionId: formData.positionId || undefined,
        managerId: formData.managerId === "none" ? undefined : formData.managerId || undefined,
        hireDate: formData.hireDate,
        jobType: formData.jobType as 'ONSITE' | 'REMOTE' | 'HYBRID',
        employmentType: formData.employmentType as 'FULL_TIME' | 'PART_TIME' | 'CONTRACTOR' | 'INTERN',
        workingHours: formData.workingHours,
        address: formData.address,
        city: formData.city,
        country: formData.country,
        basicSalary: formData.basicSalary,
        salary: calculateTotalSalary(),
        currencyId: formData.currencyId || undefined,
        allowances: formData.allowances,
        password: formData.password || undefined,
        avatarUrl: formData.avatarUrl || undefined,
      }

      await createEmployeeMutation.mutateAsync(employeeData)
      router.push('/employees')
    } catch (error) {
      // Error is handled by the mutation
    }
  }

  const isSubmitting = createEmployeeMutation.isPending
  const refDataLoading =
    departmentsLoading || positionsLoading || managersLoading
  const disableCreateActions = isSubmitting || refDataLoading

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Link href="/employees">
            <Button variant="outline" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t("employeesNew.back")}
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold">{t("employeesNew.title")}</h1>
            <p className="text-muted-foreground">{t("employeesNew.subtitle")}</p>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <Button onClick={() => router.push('/employees')} variant="outline">
            {t("employeesNew.cancel")}
          </Button>
          <Button onClick={handleSubmit} disabled={disableCreateActions}>
            {isSubmitting ? (
              <>
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                {t("employeesNew.creating")}
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                {t("employeesNew.create")}
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Progress Indicator */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            {Array.from({ length: totalSteps }, (_, i) => i + 1).map((step) => (
              <div key={step} className="flex items-start">
                <div className="flex flex-col items-center">
                  <div className={`flex items-center justify-center w-8 h-8 rounded-full border-2 ${
                    step <= currentStep
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'border-gray-300 text-gray-500'
                  }`}>
                    {step < currentStep ? '✓' : step}
                  </div>
                  <span className={`text-xs mt-1 font-medium whitespace-nowrap ${
                    step <= currentStep ? 'text-emerald-600' : 'text-gray-400'
                  }`}>
                    {stepLabels[step - 1]}
                  </span>
                </div>
                {step < totalSteps && (
                  <div className={`w-16 h-0.5 mx-2 mt-4 ${
                    step < currentStep ? 'bg-emerald-600' : 'bg-gray-300'
                  }`} />
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Form Steps */}
      <Tabs value={currentStep.toString()} className="space-y-6">
        <div className="overflow-x-auto pb-1">
        <TabsList className="grid grid-cols-4 min-w-[380px] w-full">
          <TabsTrigger value="1" disabled={currentStep < 1}>
            <User className="mr-2 h-4 w-4" />
            {t("employeesNew.steps.basic")}
          </TabsTrigger>
          <TabsTrigger value="2" disabled={currentStep < 2}>
            <Building className="mr-2 h-4 w-4" />
            {t("employeesNew.steps.employment")}
          </TabsTrigger>
          <TabsTrigger value="3" disabled={currentStep < 3}>
            <DollarSign className="mr-2 h-4 w-4" />
            {t("employeesNew.steps.salary")}
          </TabsTrigger>
          <TabsTrigger value="4" disabled={currentStep < 4}>
            <Users className="mr-2 h-4 w-4" />
            {t("employeesNew.steps.review")}
          </TabsTrigger>
        </TabsList>
        </div>

        {/* Step 1: Basic Information */}
        <TabsContent value="1">
          <Card>
            <CardHeader>
              <CardTitle>{t("employeesNew.basicTitle")}</CardTitle>
              <CardDescription>{t("employeesNew.basicDesc")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col items-center gap-2 py-2">
                <div className="relative group">
                  <Avatar className="h-24 w-24 border shadow-lg rounded-full overflow-hidden">
                    <AvatarImage src={formData.avatarUrl || ""} alt="Employee Profile" />
                    <AvatarFallback className="text-xl font-bold bg-muted">
                      {formData.firstName?.[0] || 'E'}{formData.lastName?.[0] || 'P'}
                    </AvatarFallback>
                  </Avatar>
                  <label className="absolute inset-0 flex items-center justify-center bg-black/50 text-white rounded-full opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity">
                    <Camera className="h-5 w-5" />
                    <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} disabled={uploadingImage} />
                  </label>
                </div>
                <div className="text-center">
                  <p className="text-sm font-medium">{t("employeesNew.profileImage", "Profile Image")}</p>
                  <p className="text-xs text-muted-foreground">{t("employeesNew.profileImageDesc", "Optional. Click to upload.")}</p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="firstName">{t("employeesNew.firstName")}</Label>
                  <Input
                    id="firstName"
                    value={formData.firstName}
                    onChange={(e) => handleInputChange('firstName', e.target.value)}
                    className={errors.firstName ? 'border-red-500' : ''}
                  />
                  {errors.firstName && <p className="text-sm text-red-500">{errors.firstName}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">{t("employeesNew.lastName")}</Label>
                  <Input
                    id="lastName"
                    value={formData.lastName}
                    onChange={(e) => handleInputChange('lastName', e.target.value)}
                    className={errors.lastName ? 'border-red-500' : ''}
                  />
                  {errors.lastName && <p className="text-sm text-red-500">{errors.lastName}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">{t("employeesNew.email")}</Label>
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
                  <Label htmlFor="phone">{t("employeesNew.phone")}</Label>
                  <Input
                    id="phone"
                    type="tel"
                    placeholder={t("employeesNew.phonePlaceholder")}
                    value={formData.phone}
                    onChange={(e) => handleInputChange('phone', e.target.value)}
                    className={errors.phone ? 'border-red-500' : ''}
                  />
                  {errors.phone && <p className="text-sm text-red-500">{errors.phone}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="dateOfBirth">{t("employeesNew.dob")}</Label>
                  <Input
                    id="dateOfBirth"
                    type="date"
                    value={formData.dateOfBirth}
                    onChange={(e) => handleInputChange('dateOfBirth', e.target.value)}
                    className={errors.dateOfBirth ? 'border-red-500' : ''}
                  />
                  {errors.dateOfBirth && <p className="text-sm text-red-500">{errors.dateOfBirth}</p>}
                </div>
              </div>

              {/* Address Section */}
              <div className="space-y-4 pt-4 border-t">
                <h3 className="text-lg font-semibold flex items-center">
                  <MapPin className="mr-2 h-5 w-5" />
                  {t("employeesNew.addressTitle")}
                </h3>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="address">{t("employeesNew.address")}</Label>
                    <Textarea
                      id="address"
                      value={formData.address}
                      onChange={(e) => handleInputChange('address', e.target.value)}
                      className={errors.address ? 'border-red-500' : ''}
                      placeholder={t("employeesNew.addressPlaceholder")}
                    />
                    {errors.address && <p className="text-sm text-red-500">{errors.address}</p>}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="city">{t("employeesNew.city")}</Label>
                      <Input
                        id="city"
                        value={formData.city}
                        onChange={(e) => handleInputChange('city', e.target.value)}
                        className={errors.city ? 'border-red-500' : ''}
                        placeholder={t("employeesNew.cityPlaceholder")}
                      />
                      {errors.city && <p className="text-sm text-red-500">{errors.city}</p>}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="country">{t("employeesNew.country")}</Label>
                      <Input
                        id="country"
                        value={formData.country}
                        onChange={(e) => handleInputChange('country', e.target.value)}
                        className={errors.country ? 'border-red-500' : ''}
                        placeholder={t("employeesNew.countryPlaceholder")}
                      />
                      {errors.country && <p className="text-sm text-red-500">{errors.country}</p>}
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Step 2: Employment Information */}
        <TabsContent value="2">
          <Card>
            <CardHeader>
              <CardTitle>{t("employeesNew.employmentTitle")}</CardTitle>
              <CardDescription>{t("employeesNew.employmentDesc")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="role">{t("employeesNew.role")}</Label>
                  <Select value={formData.role} onValueChange={(value) => handleInputChange('role', value)}>
                    <SelectTrigger className={errors.role ? 'border-red-500' : ''}>
                      <SelectValue placeholder={t("employeesNew.selectRole")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="EMPLOYEE">{getRoleDisplayName("EMPLOYEE")}</SelectItem>
                      <SelectItem value="MANAGER">{getRoleDisplayName("MANAGER")}</SelectItem>
                      <SelectItem value="HR">{getRoleDisplayName("HR")}</SelectItem>
                      {canManageAdmin && <SelectItem value="ADMIN">{getRoleDisplayName("ADMIN")}</SelectItem>}
                    </SelectContent>
                  </Select>
                  {errors.role && <p className="text-sm text-red-500">{errors.role}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="departmentId">{t("employeesNew.department")}</Label>
                  <Select value={formData.departmentId} onValueChange={(value) => handleInputChange('departmentId', value)}>
                    <SelectTrigger className={errors.departmentId ? 'border-red-500' : ''}>
                      <SelectValue placeholder={t("employeesNew.selectDepartment")} />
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
                  <Label htmlFor="positionId">{t("employeesNew.position")}</Label>
                  <Combobox
                    options={positions.map((position) => ({
                      value: position.id,
                      label: position.title,
                      description: position.description || undefined,
                    }))}
                    value={formData.positionId}
                    onValueChange={(value) => handleInputChange('positionId', value)}
                    placeholder={positionsLoading ? t("employeesNew.loadingPositions") : t("employeesNew.selectPosition")}
                    searchPlaceholder={t("employeesNew.searchPositions")}
                    emptyText={t("employeesNew.noPositions")}
                    disabled={!formData.departmentId || positionsLoading}
                  />
                  {!formData.departmentId && (
                    <p className="text-sm text-muted-foreground">
                      {t("employeesNew.selectDeptFirst")}
                    </p>
                  )}
                  {positionsLoading && (
                    <p className="text-sm text-blue-600 flex items-center gap-1">
                      <RefreshCw className="h-3 w-3 animate-spin" />
                      {t("employeesNew.loadingPositions")}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="managerId">{t("employeesNew.manager")}</Label>
                  <Select value={formData.managerId} onValueChange={(value) => handleInputChange('managerId', value)}>
                    <SelectTrigger>
                      <SelectValue placeholder={t("employeesNew.selectManager")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{t("employeesNew.noManager")}</SelectItem>
                      {managers.map((manager) => (
                        <SelectItem key={manager.id} value={manager.id}>
                          {manager.firstName} {manager.lastName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="hireDate">{t("employeesNew.hireDate")}</Label>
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
                  <Label htmlFor="employmentType">{t("employeesNew.employmentType")}</Label>
                  <Select value={formData.employmentType} onValueChange={(value) => handleInputChange('employmentType', value)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="FULL_TIME">{t("employeesNew.employmentTypes.fullTime")}</SelectItem>
                      <SelectItem value="PART_TIME">{t("employeesNew.employmentTypes.partTime")}</SelectItem>
                      <SelectItem value="CONTRACTOR">{t("employeesNew.employmentTypes.contractor")}</SelectItem>
                      <SelectItem value="INTERN">{t("employeesNew.employmentTypes.intern")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="jobType">{t("employeesNew.jobType")}</Label>
                  <Select value={formData.jobType} onValueChange={(value) => handleInputChange('jobType', value)}>
                    <SelectTrigger className={errors.jobType ? 'border-red-500' : ''}>
                      <SelectValue placeholder={t("employeesNew.selectJobType")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ONSITE">{t("employeesNew.jobTypes.onsite")}</SelectItem>
                      <SelectItem value="REMOTE">{t("employeesNew.jobTypes.remote")}</SelectItem>
                      <SelectItem value="HYBRID">{t("employeesNew.jobTypes.hybrid")}</SelectItem>
                    </SelectContent>
                  </Select>
                  {errors.jobType && <p className="text-sm text-red-500">{errors.jobType}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="workingHours">{t("employeesNew.workingHours")}</Label>
                  <Input
                    id="workingHours"
                    type="number"
                    min="1"
                    max="80"
                    value={formData.workingHours || ''}
                    onChange={(e) => handleInputChange('workingHours', parseInt(e.target.value) || 0)}
                    className={errors.workingHours ? 'border-red-500' : ''}
                    placeholder={t("employeesNew.workingHoursPlaceholder")}
                  />
                  {errors.workingHours && <p className="text-sm text-red-500">{errors.workingHours}</p>}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Step 3: Salary Information */}
        <TabsContent value="3">
          <Card>
            <CardHeader>
              <CardTitle>{t("employeesNew.salaryTitle")}</CardTitle>
              <CardDescription>{t("employeesNew.salaryDesc")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="basicSalary">{t("employeesNew.basicSalary")}</Label>
                  <Input
                    id="basicSalary"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.basicSalary || ''}
                    onChange={(e) => handleInputChange('basicSalary', parseFloat(e.target.value) || 0)}
                    className={errors.basicSalary ? 'border-red-500' : ''}
                    placeholder={t("employeesNew.basicSalaryPlaceholder")}
                  />
                  {errors.basicSalary && <p className="text-sm text-red-500">{errors.basicSalary}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="currencyId">{t("employeesNew.currency", "Currency")}</Label>
                  <Select
                    value={formData.currencyId}
                    onValueChange={(value) => handleInputChange('currencyId', value)}
                    disabled={currenciesLoading}
                  >
                    <SelectTrigger id="currencyId">
                      <SelectValue placeholder={t("employeesNew.currencyPlaceholder", "Select currency")} />
                    </SelectTrigger>
                    <SelectContent>
                      {currencies.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.code} — {c.name} ({c.symbol})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Allowances */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label className="text-base font-medium">{t("employeesNew.allowances")}</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addAllowance}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    {t("employeesNew.addAllowance")}
                  </Button>
                </div>

                {formData.allowances.length === 0 ? (
                  <div className="text-center py-8 border-2 border-dashed border-muted-foreground/25 rounded-lg">
                    <DollarSign className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                    <p className="text-sm text-muted-foreground">{t("employeesNew.noAllowances")}</p>
                    <p className="text-xs text-muted-foreground">{t("employeesNew.noAllowancesHint")}</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {formData.allowances.map((allowance, index) => (
                      <div key={allowance.id} className="flex items-center space-x-2 p-3 border rounded-lg">
                        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-2">
                          <div>
                            <Input
                              placeholder={t("employeesNew.allowanceNamePlaceholder")}
                              value={allowance.name}
                              onChange={(e) => handleAllowanceChange(index, 'name', e.target.value)}
                            />
                          </div>
                          <div className="flex items-center space-x-2">
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder={t("employeesNew.amount")}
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

              {/* Total Salary Display */}
              <div className="border-t pt-4">
                <div className="bg-muted/50 p-4 rounded-lg">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-muted-foreground">{t("employeesNew.totalSalary")}</span>
                    <span className="text-2xl font-bold">
                      {currencySymbol}{calculateTotalSalary().toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {t("employeesNew.basicLine", {
                      symbol: currencySymbol,
                      basic: (Number(formData.basicSalary) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                      allowances: formData.allowances.reduce((sum, allowance) => sum + (Number(allowance.amount) || 0), 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    })}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Step 4: Review Information */}
        <TabsContent value="4">
          <Card>
            <CardHeader>
              <CardTitle>{t("employeesNew.reviewTitle")}</CardTitle>
              <CardDescription>{t("employeesNew.reviewDesc")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Basic Information */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold flex items-center">
                  <User className="mr-2 h-5 w-5" />
                  {t("employeesNew.basicTitle")}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-muted/50 rounded-lg">
                  <div>
                    <span className="text-sm font-medium text-muted-foreground">{t("employeesNew.name")}</span>
                    <p className="font-medium">{formData.firstName} {formData.lastName}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-muted-foreground">{t("employeesNew.email").replace(" *", ":")}</span>
                    <p className="font-medium">{formData.email}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-muted-foreground">{t("employeesNew.phone").replace(" *", ":")}</span>
                    <p className="font-medium">{formData.phone}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-muted-foreground">{t("employeesNew.dob").replace(" *", ":")}</span>
                    <p className="font-medium">{formData.dateOfBirth ? new Date(formData.dateOfBirth).toLocaleDateString() : t("employeesNew.notProvided")}</p>
                  </div>
                </div>
              </div>

              {/* Employment Information */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold flex items-center">
                  <Building className="mr-2 h-5 w-5" />
                  {t("employeesNew.employmentTitle")}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-muted/50 rounded-lg">
                  <div>
                    <span className="text-sm font-medium text-muted-foreground">{t("employeesNew.role").replace(" *", ":")}</span>
                    <p className="font-medium">{getRoleDisplayName(formData.role)}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-muted-foreground">{t("employeesNew.department").replace(" *", ":")}</span>
                    <p className="font-medium">{departments.find(d => d.id === formData.departmentId)?.name || t("employeesNew.notSelected")}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-muted-foreground">{t("employeesNew.position")}:</span>
                    <p className="font-medium">{positions.find(p => p.id === formData.positionId)?.title || t("employeesNew.notSelected")}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-muted-foreground">{t("employeesNew.manager")}:</span>
                    <p className="font-medium">
                      {formData.managerId === "none" || !formData.managerId 
                        ? t("employeesNew.noManager") 
                        : managers.find(m => m.id === formData.managerId)?.firstName + ' ' + managers.find(m => m.id === formData.managerId)?.lastName || t("employeesNew.notSelected")
                      }
                    </p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-muted-foreground">{t("employeesNew.hireDate").replace(" *", ":")}</span>
                    <p className="font-medium">{formData.hireDate ? new Date(formData.hireDate).toLocaleDateString() : t("employeesNew.notProvided")}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-muted-foreground">{t("employeesNew.jobType").replace(" *", ":")}</span>
                    <p className="font-medium capitalize">{formData.jobType?.toLowerCase()}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-muted-foreground">{t("employeesNew.workingHours").replace(" *", ":")}</span>
                    <p className="font-medium">{t("employeesNew.hoursPerWeek", { count: formData.workingHours || 0 })}</p>
                  </div>
                </div>
              </div>

              {/* Salary Information */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold flex items-center">
                  <DollarSign className="mr-2 h-5 w-5" />
                  {t("employeesNew.salaryTitle")}
                </h3>
                <div className="p-4 bg-muted/50 rounded-lg">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <div>
                      <span className="text-sm font-medium text-muted-foreground">{t("employeesNew.basicSalary").replace(" *", ":")}</span>
                      <p className="font-medium text-lg">{currencySymbol}{(Number(formData.basicSalary) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                    </div>
                    <div>
                      <span className="text-sm font-medium text-muted-foreground">{t("employeesNew.totalSalary")}</span>
                      <p className="font-medium text-lg text-green-600">{currencySymbol}{calculateTotalSalary().toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                    </div>
                  </div>
                  
                  {formData.allowances.length > 0 && (
                    <div>
                      <span className="text-sm font-medium text-muted-foreground">{t("employeesNew.allowances")}:</span>
                      <div className="mt-2 space-y-2">
                        {formData.allowances.map((allowance) => (
                          <div key={allowance.id} className="flex justify-between items-center py-1">
                            <span className="text-sm">{allowance.name}</span>
                            <span className="font-medium">{currencySymbol}{(allowance.amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Address Information */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold flex items-center">
                  <MapPin className="mr-2 h-5 w-5" />
                  {t("employeesNew.addressTitle")}
                </h3>
                <div className="p-4 bg-muted/50 rounded-lg">
                  <div className="space-y-2">
                    <div>
                      <span className="text-sm font-medium text-muted-foreground">{t("employeesNew.address").replace(" *", ":")}</span>
                      <p className="font-medium">{formData.address || t("employeesNew.notProvided")}</p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <span className="text-sm font-medium text-muted-foreground">{t("employeesNew.city").replace(" *", ":")}</span>
                        <p className="font-medium">{formData.city || t("employeesNew.notProvided")}</p>
                      </div>
                      <div>
                        <span className="text-sm font-medium text-muted-foreground">{t("employeesNew.country").replace(" *", ":")}</span>
                        <p className="font-medium">{formData.country || t("employeesNew.notProvided")}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Additional Information */}
              {formData.notes && (
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold flex items-center">
                    <Users className="mr-2 h-5 w-5" />
                    {t("employeesNew.additionalInfo")}
                  </h3>
                  <div className="p-4 bg-muted/50 rounded-lg">
                    <span className="text-sm font-medium text-muted-foreground">{t("employeesNew.notes")}:</span>
                    <p className="font-medium mt-1">{formData.notes}</p>
                  </div>
                </div>
              )}

              {/* Password */}
              <div className="space-y-2">
                <Label htmlFor="password">{t("employeesNew.password")}</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={formData.password}
                    onChange={(e) => handleInputChange('password', e.target.value)}
                    placeholder={t("employeesNew.passwordPlaceholder")}
                    minLength={8}
                    aria-invalid={!!errors.password}
                    className={cn(
                      "pr-10",
                      errors.password ? 'border-destructive' : undefined
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors duration-200 focus:outline-none"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-sm text-destructive">{errors.password}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  {t("employeesNew.passwordHint")}
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Navigation */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex justify-between">
            <Button
              variant="outline"
              onClick={handlePrevious}
              disabled={currentStep === 1}
            >
              <ChevronLeft className="mr-2 h-4 w-4" />
              {t("employeesNew.previous")}
            </Button>
            <div className="flex space-x-2">
              {currentStep < totalSteps ? (
                <Button onClick={handleNext}>
                  {t("employeesNew.next")}
                  <ChevronRight className="ml-2 h-4 w-4" />
                </Button>
              ) : (
                <Button onClick={handleSubmit} disabled={disableCreateActions}>
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      {t("employeesNew.creatingEmployee")}
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      {t("employeesNew.create")}
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}