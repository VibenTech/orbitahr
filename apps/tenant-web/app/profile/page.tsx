"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DetailPageSkeleton } from "@/components/ui/skeletons"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import {
  User,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Building,
  Briefcase,
  Edit,
  Save,
  X,
  Shield,
  AlertCircle,
  RefreshCw,
  HeartHandshake,
  Landmark,
  Download,
  Trash2,
  Globe,
  CreditCard,
} from "lucide-react"
import { useUser, useAuthStore } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { toast } from "sonner"
import { apiClient } from "@/lib/api"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { z } from "zod"
import { useTranslation } from "react-i18next"
import { requiredText, optionalText, optionalLongText, optionalPhoneField, validateForm, LIMITS } from "@/lib/validation/limits"

interface SelfServiceForm {
  phone: string
  address: string
  city: string
  country: string
  dateOfBirth: string
  emergencyContactName: string
  emergencyContactPhone: string
  emergencyContactRelation: string
  bankAccountNumber: string
  bankName: string
  bankBranchCode: string
}

function Field({ label, value, editing, id, type = "text", onChange, placeholder, t }: {
  label: string; value: string; editing: boolean; id: string; type?: string
  onChange: (v: string) => void; placeholder?: string; t: any
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {editing ? (
        <Input id={id} type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      ) : (
        <p className="text-sm py-2 text-foreground">{value || <span className="text-muted-foreground italic">{t('profile.not_provided')}</span>}</p>
      )}
    </div>
  )
}

export default function EmployeeProfilePage() {
  const { t } = useTranslation()
  const user = useUser()
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState("personal")
  const [editing, setEditing] = useState<string | null>(null)
  const [form, setForm] = useState<SelfServiceForm>({
    phone: "", address: "", city: "", country: "", dateOfBirth: "",
    emergencyContactName: "", emergencyContactPhone: "", emergencyContactRelation: "",
    bankAccountNumber: "", bankName: "", bankBranchCode: "",
  })

  const [companyForm, setCompanyForm] = useState({ name: "", logoUrl: "" })
  const [isEditingCompany, setIsEditingCompany] = useState(false)
  const [logoUploading, setLogoUploading] = useState(false)

  // Zod schemas with translations
  const selfServiceSchema = z.object({
    phone: optionalPhoneField(t('profile.phone')),
    address: optionalLongText(t('profile.address'), LIMITS.MEDIUM),
    city: optionalText(t('profile.city'), LIMITS.SHORT),
    country: optionalText(t('profile.country'), LIMITS.SHORT),
    dateOfBirth: optionalText(t('profile.dob'), LIMITS.TINY),
    emergencyContactName: optionalText(t('profile.contact_name'), LIMITS.NAME),
    emergencyContactPhone: optionalPhoneField(t('profile.phone')),
    emergencyContactRelation: optionalText(t('profile.relation'), LIMITS.TINY),
    bankAccountNumber: optionalText(t('profile.account_number'), LIMITS.SHORT),
    bankName: optionalText(t('profile.bank_name'), LIMITS.SHORT),
    bankBranchCode: optionalText(t('profile.branch_code'), LIMITS.TINY),
  })

  const companySettingsSchema = z.object({
    name: requiredText(t('profile.company_name'), LIMITS.NAME),
    logoUrl: optionalText(t('profile.logo_url') || "Logo URL", LIMITS.URL),
  })

  const hasPermission = useHasPermission()

  const { data: profile, isLoading, error, refetch } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const res = await apiClient.getProfile()
      if (!res.success) throw new Error(res.message || t('profile.load_error'))
      return res.data
    },
  })

  const { data: tenantSettings, refetch: refetchTenantSettings } = useQuery({
    queryKey: ["tenantSettings"],
    queryFn: async () => {
      const res = await apiClient.getTenantSettings()
      if (!res.success) throw new Error(res.message || t('profile.load_error'))
      return res.data
    },
    enabled: hasPermission("settings:edit"),
  })

  useEffect(() => {
    if (tenantSettings) {
      setCompanyForm({
        name: tenantSettings.name || "",
        logoUrl: tenantSettings.logoUrl || "",
      })
    }
  }, [tenantSettings])

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const loadingToast = toast.loading(t('common.loading'))
    try {
      const res = await apiClient.uploadFile(file, {
        category: 'avatars',
        entityType: 'user',
        entityId: profile?.id || user?.id
      })
      
      if (!res.success) {
        throw new Error(res.message || t('profile.upload_failed'))
      }

      toast.dismiss(loadingToast)
      toast.success(t('profile.profile_picture_updated'))
      queryClient.invalidateQueries({ queryKey: ["profile"] })
      
      const { refreshPermissions } = useAuthStore.getState()
      await refreshPermissions()
    } catch (err) {
      toast.dismiss(loadingToast)
      toast.error(err instanceof Error ? err.message : t('profile.upload_failed'))
    }
  }

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setLogoUploading(true)
    const loadingToast = toast.loading(t('common.loading'))
    try {
      const res = await apiClient.uploadFile(file, {
        category: 'logos'
      })
      if (!res.success || !res.data) throw new Error(res.message || t('profile.upload_failed'))

      toast.dismiss(loadingToast)
      toast.success(t('profile.logo_uploaded'))
      setCompanyForm(f => ({ ...f, logoUrl: res.data?.url || "" }))
    } catch (err) {
      toast.dismiss(loadingToast)
      toast.error(err instanceof Error ? err.message : t('profile.upload_failed'))
    } finally {
      setLogoUploading(false)
    }
  }

  const handleSaveCompany = async () => {
    const check = validateForm(companySettingsSchema, {
      name: companyForm.name,
      logoUrl: companyForm.logoUrl || undefined,
    })
    if (!check.success) {
      toast.error(check.firstError)
      return
    }

    const loadingToast = toast.loading(t('profile.saving_company'))
    try {
      const res = await apiClient.updateTenantSettings({
        name: companyForm.name.trim(),
        logoUrl: companyForm.logoUrl || null,
      })
      if (!res.success) throw new Error(res.message || t('profile.save_failed'))

      toast.dismiss(loadingToast)
      toast.success(t('profile.company_saved'))
      setIsEditingCompany(false)
      refetchTenantSettings()
      
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("tenant-settings-updated"))
      }
    } catch (err) {
      toast.dismiss(loadingToast)
      toast.error(err instanceof Error ? err.message : t('profile.save_failed'))
    }
  }

  const updateMutation = useMutation({
    mutationFn: async (data: Partial<SelfServiceForm>) => {
      const res = await apiClient.updateProfile(data as any)
      if (!res.success) throw new Error(res.message || t('profile.update_failed'))
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] })
      setEditing(null)
      toast.success(t('profile.update_success'))
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const exportMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.getMyData()
      if (!res.success) throw new Error(res.message || t('profile.update_failed'))
      return res.data
    },
    onSuccess: (data) => {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a"); a.href = url; a.download = "my-data.json"; a.click()
      URL.revokeObjectURL(url)
      toast.success(t('profile.export_success'))
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const eraseMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.eraseMyData()
      if (!res.success) throw new Error(res.message || t('profile.update_failed'))
      return res.data
    },
    onSuccess: () => toast.success(t('profile.erase_data_success') || "Personal data erased"),
    onError: (e: Error) => toast.error(e.message),
  })

  const startEdit = (section: string) => {
    if (!profile) return
    setForm({
      phone: profile.phone || "",
      address: profile.address || "",
      city: profile.city || "",
      country: profile.country || "",
      dateOfBirth: profile.dateOfBirth ? new Date(profile.dateOfBirth).toISOString().split("T")[0] : "",
      emergencyContactName: profile.emergencyContactName || "",
      emergencyContactPhone: profile.emergencyContactPhone || "",
      emergencyContactRelation: profile.emergencyContactRelation || "",
      bankAccountNumber: profile.bankAccountNumber || "",
      bankName: profile.bankName || "",
      bankBranchCode: profile.bankBranchCode || "",
    })
    setEditing(section)
  }

  const saveSection = (section: string) => {
    if (!profile) return

    const check = validateForm(selfServiceSchema, form)
    if (!check.success) {
      toast.error(check.firstError)
      return
    }

    const keys: Record<string, (keyof SelfServiceForm)[]> = {
      personal: ["phone", "address", "city", "country", "dateOfBirth"],
      emergency: ["emergencyContactName", "emergencyContactPhone", "emergencyContactRelation"],
      bank: ["bankAccountNumber", "bankName", "bankBranchCode"],
    }
    const updates: Partial<SelfServiceForm> = {}
    for (const k of keys[section] ?? []) {
      if (form[k] !== (((profile as any)[k]) || "")) updates[k] = form[k]
    }
    updateMutation.mutate(updates)
  }

  const fmt = (d: string | Date | null | undefined) =>
    d ? new Date(d).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }) : t('profile.not_provided')

  const initials = (p: any) => `${p?.firstName?.[0] ?? ""}${p?.lastName?.[0] ?? ""}`.toUpperCase()

  if (isLoading) return (
    <div className="w-full py-6"><DetailPageSkeleton /></div>
  )
  if (error || !profile) return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4">
      <AlertCircle className="h-8 w-8 text-destructive" />
      <p className="text-destructive">{(error as Error)?.message || t('profile.load_error')}</p>
      <Button onClick={() => refetch()}><RefreshCw className="h-4 w-4 mr-2" />{t('common.retry')}</Button>
    </div>
  )

  return (
    <div className="w-full py-6 space-y-6">
      {/* Header card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="relative group h-20 w-20 rounded-full overflow-hidden cursor-pointer shadow-md transition-transform duration-300 hover:scale-105">
              <Avatar className="h-full w-full text-xl">
                <AvatarImage src={profile.avatarUrl || profile.avatar || ""} alt={`${profile.firstName} ${profile.lastName} avatar`} />
                <AvatarFallback>{initials(profile)}</AvatarFallback>
              </Avatar>
              <label htmlFor="avatar-upload" className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-300 rounded-full cursor-pointer text-white">
                <Edit className="h-5 w-5" />
                <span className="text-[10px] font-semibold mt-1">{t('profile.upload')}</span>
              </label>
              <input
                id="avatar-upload"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarUpload}
              />
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-2xl font-bold">{profile.firstName} {profile.lastName}</h1>
              <p className="text-muted-foreground text-sm mt-0.5">{profile.email}</p>
              <div className="flex flex-wrap gap-2 mt-2">
                <Badge variant="secondary">{profile.role}</Badge>
                {profile.department?.name && <Badge variant="outline">{profile.department.name}</Badge>}
                {!profile.isActive && <Badge variant="destructive">{t('dashboard.inactive')}</Badge>}
              </div>
            </div>
            <div className="text-sm text-muted-foreground sm:text-right space-y-1">
              <p>{t('profile.joined', { date: fmt(profile.hireDate) })}</p>
              {profile.manager && <p>{t('profile.reports_to', { name: `${profile.manager.firstName} ${profile.manager.lastName}` })}</p>}
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <div className="overflow-x-auto pb-1">
          <TabsList className={`grid w-full min-w-0 ${hasPermission("settings:edit") ? "grid-cols-5" : "grid-cols-4"}`}>
            <TabsTrigger value="personal"><User className="h-4 w-4 mr-1.5 hidden sm:inline" />{t('profile.personal')}</TabsTrigger>
            <TabsTrigger value="emergency"><HeartHandshake className="h-4 w-4 mr-1.5 hidden sm:inline" />{t('profile.emergency')}</TabsTrigger>
            <TabsTrigger value="bank"><Landmark className="h-4 w-4 mr-1.5 hidden sm:inline" />{t('profile.bank')}</TabsTrigger>
            {hasPermission("settings:edit") && (
              <TabsTrigger value="company"><Building className="h-4 w-4 mr-1.5 hidden sm:inline" />{t('profile.company')}</TabsTrigger>
            )}
            <TabsTrigger value="privacy"><Shield className="h-4 w-4 mr-1.5 hidden sm:inline" />{t('profile.privacy')}</TabsTrigger>
          </TabsList>
        </div>

        {/* ── Personal ─────────────────────────────────────── */}
        <TabsContent value="personal">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="text-base">{t('profile.personal_info')}</CardTitle>
                <CardDescription>{t('profile.personal_info_desc')}</CardDescription>
              </div>
              {editing === "personal" ? (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setEditing(null)}><X className="h-4 w-4 mr-1" />{t('common.cancel')}</Button>
                  <Button size="sm" onClick={() => saveSection("personal")} disabled={updateMutation.isPending}><Save className="h-4 w-4 mr-1" />{updateMutation.isPending ? t('common.loading') : t('common.save')}</Button>
                </div>
              ) : (
                <Button size="sm" variant="outline" onClick={() => startEdit("personal")}><Edit className="h-4 w-4 mr-1" />{t('common.edit')}</Button>
              )}
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
              <div className="space-y-1.5">
                <Label>{t('profile.email')}</Label>
                <div className="flex items-center gap-2 py-2">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{profile.email}</span>
                </div>
              </div>
              <Field label={t('profile.phone')} id="phone" value={form.phone} editing={editing === "personal"} t={t}
                onChange={(v) => setForm((f) => ({ ...f, phone: v }))} placeholder="+1 (555) 000-0000" />
              <Field label={t('profile.dob')} id="dob" type="date" value={form.dateOfBirth} editing={editing === "personal"} t={t}
                onChange={(v) => setForm((f) => ({ ...f, dateOfBirth: v }))} />
              <div />
              <Field label={t('profile.street_address')} id="address" value={form.address} editing={editing === "personal"} t={t}
                onChange={(v) => setForm((f) => ({ ...f, address: v }))} placeholder={t('profile.placeholder.street_address', "123 Main St")} />
              <Field label={t('profile.city')} id="city" value={form.city} editing={editing === "personal"} t={t}
                onChange={(v) => setForm((f) => ({ ...f, city: v }))} placeholder={t('profile.placeholder.city', "New York")} />
              <Field label={t('profile.country')} id="country" value={form.country} editing={editing === "personal"} t={t}
                onChange={(v) => setForm((f) => ({ ...f, country: v }))} placeholder={t('profile.placeholder.country', "United States")} />

              {editing !== "personal" && (
                <>
                  <div className="sm:col-span-2"><Separator /></div>
                  <div className="space-y-1.5">
                    <Label>{t('profile.address')}</Label>
                    <div className="flex items-start gap-2 py-2">
                      <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                      <span className="text-sm">{[profile.address, profile.city, profile.country].filter(Boolean).join(", ") || t('profile.not_provided')}</span>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>{t('profile.dob')}</Label>
                    <div className="flex items-center gap-2 py-2">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">{fmt(profile.dateOfBirth)}</span>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Emergency Contact ────────────────────────────── */}
        <TabsContent value="emergency">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="text-base">{t('profile.emergency_contacts')}</CardTitle>
                <CardDescription>{t('profile.emergency_contacts_desc', "Who to contact in case of emergency")}</CardDescription>
              </div>
              {editing === "emergency" ? (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setEditing(null)}><X className="h-4 w-4 mr-1" />{t('common.cancel')}</Button>
                  <Button size="sm" onClick={() => saveSection("emergency")} disabled={updateMutation.isPending}><Save className="h-4 w-4 mr-1" />{updateMutation.isPending ? t('common.loading') : t('common.save')}</Button>
                </div>
              ) : (
                <Button size="sm" variant="outline" onClick={() => startEdit("emergency")}><Edit className="h-4 w-4 mr-1" />{t('common.edit')}</Button>
              )}
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
              <Field label={t('profile.contact_name')} id="ec-name" value={form.emergencyContactName} editing={editing === "emergency"} t={t}
                onChange={(v) => setForm((f) => ({ ...f, emergencyContactName: v }))} placeholder={t('profile.placeholder.contact_name', "Jane Doe")} />
              <Field label={t('profile.phone')} id="ec-phone" value={form.emergencyContactPhone} editing={editing === "emergency"} t={t}
                onChange={(v) => setForm((f) => ({ ...f, emergencyContactPhone: v }))} placeholder="+1 (555) 000-0000" />
              <Field label={t('profile.relationship')} id="ec-rel" value={form.emergencyContactRelation} editing={editing === "emergency"} t={t}
                onChange={(v) => setForm((f) => ({ ...f, emergencyContactRelation: v }))} placeholder={t('profile.placeholder.relationship', "Spouse, Parent, Sibling…")} />

              {editing !== "emergency" && (
                <div className="sm:col-span-2 bg-muted/40 rounded-lg p-4 space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <HeartHandshake className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{profile.emergencyContactName || t('profile.not_provided')}</span>
                    {profile.emergencyContactRelation && <Badge variant="outline" className="text-xs">{profile.emergencyContactRelation}</Badge>}
                  </div>
                  {profile.emergencyContactPhone && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Phone className="h-4 w-4" />{profile.emergencyContactPhone}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Bank Details ──────────────────────────────────── */}
        <TabsContent value="bank">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="text-base">{t('profile.bank_details')}</CardTitle>
                <CardDescription>{t('profile.bank_details_desc', "Your financial information for payroll processing")}</CardDescription>
              </div>
              {editing === "bank" ? (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setEditing(null)}><X className="h-4 w-4 mr-1" />{t('common.cancel')}</Button>
                  <Button size="sm" onClick={() => saveSection("bank")} disabled={updateMutation.isPending}><Save className="h-4 w-4 mr-1" />{updateMutation.isPending ? t('common.loading') : t('common.save')}</Button>
                </div>
              ) : (
                <Button size="sm" variant="outline" onClick={() => startEdit("bank")}><Edit className="h-4 w-4 mr-1" />{t('common.edit')}</Button>
              )}
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
              <Field label={t('profile.bank_name')} id="bank-name" value={form.bankName} editing={editing === "bank"} t={t}
                onChange={(v) => setForm((f) => ({ ...f, bankName: v }))} placeholder={t('profile.placeholder.bank_name', "Chase Bank")} />
              <Field label={t('profile.account_number')} id="bank-acc" value={form.bankAccountNumber} editing={editing === "bank"} t={t}
                onChange={(v) => setForm((f) => ({ ...f, bankAccountNumber: v }))} placeholder="**** **** 1234" />
              <Field label={t('profile.branch_code')} id="bank-branch" value={form.bankBranchCode} editing={editing === "bank"} t={t}
                onChange={(v) => setForm((f) => ({ ...f, bankBranchCode: v }))} placeholder="021000021" />

              {editing !== "bank" && (
                <div className="sm:col-span-2 bg-muted/40 rounded-lg p-4 space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <Landmark className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{profile.bankName || t('profile.not_provided')}</span>
                  </div>
                  {profile.bankAccountNumber && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <CreditCard className="h-4 w-4" />
                      {"•".repeat(8) + profile.bankAccountNumber.slice(-4)}
                    </div>
                  )}
                  {profile.bankBranchCode && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Globe className="h-4 w-4" />{t('profile.branch_code')}: {profile.bankBranchCode}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Company Tab (Admin only) ───────────────────────── */}
        {hasPermission("settings:edit") && (
          <TabsContent value="company">
            <Card className="overflow-hidden transition-all duration-300 hover:shadow-lg border-primary/10">
              <CardHeader className="flex flex-row items-center justify-between pb-3 bg-gradient-to-r from-primary/5 to-transparent">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Building className="h-4 w-4 text-primary" />
                    {t('profile.company_settings')}
                  </CardTitle>
                  <CardDescription>{t('profile.company_settings_desc', "Manage organization identity and branding")}</CardDescription>
                </div>
                {isEditingCompany ? (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setIsEditingCompany(false)
                        if (tenantSettings) {
                          setCompanyForm({
                            name: tenantSettings.name || "",
                            logoUrl: tenantSettings.logoUrl || "",
                          })
                        }
                      }}
                    >
                      <X className="h-4 w-4 mr-1" />
                      {t('common.cancel')}
                    </Button>
                    <Button size="sm" onClick={handleSaveCompany}>
                      <Save className="h-4 w-4 mr-1" />
                      {t('common.save')}
                    </Button>
                  </div>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => setIsEditingCompany(true)}>
                    <Edit className="h-4 w-4 mr-1" />
                    {t('common.edit')}
                  </Button>
                )}
              </CardHeader>
              <CardContent className="pt-6 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  {/* Left Column: Logo Upload */}
                  <div className="flex flex-col items-center justify-center space-y-4 p-4 border border-dashed border-border rounded-xl bg-muted/20 relative group">
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('profile.company_logo')}</Label>
                    
                    <div className="relative h-32 w-32 rounded-xl border border-border bg-background flex items-center justify-center overflow-hidden shadow-inner">
                      {companyForm.logoUrl ? (
                        <img
                          src={companyForm.logoUrl}
                          alt={t('profile.company_logo_preview', "Company Logo Preview")}
                          className="h-full w-full object-contain p-2"
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center text-muted-foreground p-4">
                          <Building className="h-10 w-10 stroke-1 mb-1" />
                          <span className="text-[10px] text-center">{t('profile.no_logo')}</span>
                        </div>
                      )}
                      
                      {isEditingCompany && (
                        <label
                          htmlFor="logo-upload"
                          className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white cursor-pointer transition-opacity duration-300"
                        >
                          {logoUploading ? (
                            <RefreshCw className="h-6 w-6 animate-spin" />
                          ) : (
                            <>
                              <Edit className="h-6 w-6 mb-1" />
                              <span className="text-xs font-medium">{t('profile.upload_logo')}</span>
                            </>
                          )}
                        </label>
                      )}
                    </div>
                    
                    {isEditingCompany && (
                      <>
                        <input
                          id="logo-upload"
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleLogoUpload}
                          disabled={logoUploading}
                        />
                        <p className="text-[10px] text-muted-foreground text-center max-w-xs">
                          {t('profile.allowed_files')}
                        </p>
                      </>
                    )}
                  </div>

                  {/* Right Column: Name & Details */}
                  <div className="md:col-span-2 space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="company-name">{t('profile.company_name')}</Label>
                      {isEditingCompany ? (
                        <Input
                          id="company-name"
                          type="text"
                          value={companyForm.name}
                          onChange={(e) => setCompanyForm(f => ({ ...f, name: e.target.value }))}
                          placeholder={t('profile.placeholder.company_name', "e.g. Acme Corp")}
                          className="max-w-md"
                        />
                      ) : (
                        <p className="text-lg font-semibold text-foreground py-1">
                          {tenantSettings?.name || <span className="text-muted-foreground italic">{t('profile.not_provided')}</span>}
                        </p>
                      )}
                    </div>

                    <div className="pt-4 border-t border-border/60 grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-xs text-muted-foreground font-medium block">{t('profile.account_role')}</span>
                        <span className="font-medium text-foreground">{profile.role}</span>
                      </div>
                      <div>
                        <span className="text-xs text-muted-foreground font-medium block">{t('profile.account_plan')}</span>
                        <span className="inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                          {t('profile.plan_professional', "Professional")}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* ── Privacy & Data (GDPR) ─────────────────────────── */}
        <TabsContent value="privacy">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2"><Download className="h-4 w-4" />{t('profile.export_data')}</CardTitle>
                <CardDescription>{t('profile.export_data_desc')}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  {t('profile.export_includes')}
                </p>
                <Button onClick={() => exportMutation.mutate()} disabled={exportMutation.isPending}>
                  <Download className="h-4 w-4 mr-2" />
                  {exportMutation.isPending ? t('profile.preparing_export') : t('profile.download_data')}
                </Button>
              </CardContent>
            </Card>

            <Card className="border-destructive/40">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2 text-destructive"><Trash2 className="h-4 w-4" />{t('profile.right_to_erasure')}</CardTitle>
                <CardDescription>{t('profile.erasure_desc')}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  {t('profile.erasure_warning')}
                </p>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" disabled={eraseMutation.isPending}>
                      <Trash2 className="h-4 w-4 mr-2" />
                      {eraseMutation.isPending ? t('profile.erasing') : t('profile.erase_data')}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>{t('profile.confirm_erase_title')}</AlertDialogTitle>
                      <AlertDialogDescription>
                        {t('profile.confirm_erase_desc')}
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                      <AlertDialogAction className="bg-destructive hover:bg-destructive/90" onClick={() => eraseMutation.mutate()}>
                        {t('profile.confirm_erase_button')}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
