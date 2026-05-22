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
import { BrandSpinner } from "@/components/ui/brand-spinner"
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
import { toast } from "sonner"
import { apiClient } from "@/lib/api"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { z } from "zod"
import { requiredText, optionalText, optionalLongText, optionalPhoneField, validateForm, LIMITS } from "@/lib/validation/limits"

const selfServiceSchema = z.object({
  phone: optionalPhoneField("Phone"),
  address: optionalLongText("Address", LIMITS.MEDIUM),
  city: optionalText("City", LIMITS.SHORT),
  country: optionalText("Country", LIMITS.SHORT),
  dateOfBirth: optionalText("Date of birth", LIMITS.TINY),
  emergencyContactName: optionalText("Emergency contact name", LIMITS.NAME),
  emergencyContactPhone: optionalPhoneField("Emergency contact phone"),
  emergencyContactRelation: optionalText("Emergency contact relation", LIMITS.TINY),
  bankAccountNumber: optionalText("Bank account number", LIMITS.SHORT),
  bankName: optionalText("Bank name", LIMITS.SHORT),
  bankBranchCode: optionalText("Bank branch code", LIMITS.TINY),
})

const companySettingsSchema = z.object({
  name: requiredText("Company name", LIMITS.NAME),
  logoUrl: optionalText("Logo URL", LIMITS.URL),
})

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

function Field({ label, value, editing, id, type = "text", onChange, placeholder }: {
  label: string; value: string; editing: boolean; id: string; type?: string
  onChange: (v: string) => void; placeholder?: string
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {editing ? (
        <Input id={id} type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      ) : (
        <p className="text-sm py-2 text-foreground">{value || <span className="text-muted-foreground italic">Not provided</span>}</p>
      )}
    </div>
  )
}

export default function EmployeeProfilePage() {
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

  const { data: profile, isLoading, error, refetch } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const res = await apiClient.getProfile()
      if (!res.success) throw new Error(res.message || "Failed to load profile")
      return res.data
    },
  })

  const { data: tenantSettings, refetch: refetchTenantSettings } = useQuery({
    queryKey: ["tenantSettings"],
    queryFn: async () => {
      const res = await apiClient.getTenantSettings()
      if (!res.success) throw new Error(res.message || "Failed to load tenant settings")
      return res.data
    },
    enabled: profile?.role === "ADMIN",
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

    const loadingToast = toast.loading("Uploading photo...")
    try {
      const res = await apiClient.uploadFile(file, {
        category: 'avatars',
        entityType: 'user',
        entityId: profile?.id || user?.id
      })
      
      if (!res.success) {
        throw new Error(res.message || "Upload failed")
      }

      toast.dismiss(loadingToast)
      toast.success("Profile picture updated!")
      queryClient.invalidateQueries({ queryKey: ["profile"] })
      
      const { refreshPermissions } = useAuthStore.getState()
      await refreshPermissions()
    } catch (err) {
      toast.dismiss(loadingToast)
      toast.error(err instanceof Error ? err.message : "Failed to upload photo")
    }
  }

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setLogoUploading(true)
    const loadingToast = toast.loading("Uploading logo...")
    try {
      const res = await apiClient.uploadFile(file, {
        category: 'logos'
      })
      if (!res.success || !res.data) throw new Error(res.message || "Upload failed")

      toast.dismiss(loadingToast)
      toast.success("Logo uploaded!")
      setCompanyForm(f => ({ ...f, logoUrl: res.data?.url || "" }))
    } catch (err) {
      toast.dismiss(loadingToast)
      toast.error(err instanceof Error ? err.message : "Failed to upload logo")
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

    const loadingToast = toast.loading("Saving company settings...")
    try {
      const res = await apiClient.updateTenantSettings({
        name: companyForm.name.trim(),
        logoUrl: companyForm.logoUrl || null,
      })
      if (!res.success) throw new Error(res.message || "Save failed")

      toast.dismiss(loadingToast)
      toast.success("Company settings saved successfully!")
      setIsEditingCompany(false)
      refetchTenantSettings()
      
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("tenant-settings-updated"))
      }
    } catch (err) {
      toast.dismiss(loadingToast)
      toast.error(err instanceof Error ? err.message : "Failed to save settings")
    }
  }

  // profile query moved above tenantSettings query to fix block-scoped variable declaration reference

  const updateMutation = useMutation({
    mutationFn: async (data: Partial<SelfServiceForm>) => {
      const res = await apiClient.updateProfile(data as any)
      if (!res.success) throw new Error(res.message || "Failed to update")
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] })
      setEditing(null)
      toast.success("Saved successfully")
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const exportMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.getMyData()
      if (!res.success) throw new Error(res.message || "Export failed")
      return res.data
    },
    onSuccess: (data) => {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a"); a.href = url; a.download = "my-data.json"; a.click()
      URL.revokeObjectURL(url)
      toast.success("Data exported successfully")
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const eraseMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.eraseMyData()
      if (!res.success) throw new Error(res.message || "Erasure failed")
      return res.data
    },
    onSuccess: () => toast.success("Personal data erased"),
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
      if (form[k] !== (profile[k as keyof typeof profile] || "")) updates[k] = form[k]
    }
    updateMutation.mutate(updates)
  }

  const fmt = (d: string | Date | null | undefined) =>
    d ? new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) : "Not provided"

  const initials = (p: any) => `${p?.firstName?.[0] ?? ""}${p?.lastName?.[0] ?? ""}`.toUpperCase()

  if (isLoading) return (
    <div className="flex min-h-[50vh] items-center justify-center"><BrandSpinner /></div>
  )
  if (error || !profile) return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4">
      <AlertCircle className="h-8 w-8 text-destructive" />
      <p className="text-destructive">{(error as Error)?.message || "Profile not found"}</p>
      <Button onClick={() => refetch()}><RefreshCw className="h-4 w-4 mr-2" />Retry</Button>
    </div>
  )

  return (
    <div className="container max-w-5xl py-6 space-y-6">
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
                <span className="text-[10px] font-semibold mt-1">Upload</span>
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
                {!profile.isActive && <Badge variant="destructive">Inactive</Badge>}
              </div>
            </div>
            <div className="text-sm text-muted-foreground sm:text-right space-y-1">
              <p>Joined {fmt(profile.hireDate)}</p>
              {profile.manager && <p>Reports to {profile.manager.firstName} {profile.manager.lastName}</p>}
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <div className="overflow-x-auto pb-1">
          <TabsList className={`grid w-full min-w-0 ${profile?.role === "ADMIN" ? "grid-cols-5" : "grid-cols-4"}`}>
            <TabsTrigger value="personal"><User className="h-4 w-4 mr-1.5 hidden sm:inline" />Personal</TabsTrigger>
            <TabsTrigger value="emergency"><HeartHandshake className="h-4 w-4 mr-1.5 hidden sm:inline" />Emergency</TabsTrigger>
            <TabsTrigger value="bank"><Landmark className="h-4 w-4 mr-1.5 hidden sm:inline" />Bank</TabsTrigger>
            {profile?.role === "ADMIN" && (
              <TabsTrigger value="company"><Building className="h-4 w-4 mr-1.5 hidden sm:inline" />Company</TabsTrigger>
            )}
            <TabsTrigger value="privacy"><Shield className="h-4 w-4 mr-1.5 hidden sm:inline" />Privacy</TabsTrigger>
          </TabsList>
        </div>

        {/* ── Personal ─────────────────────────────────────── */}
        <TabsContent value="personal">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="text-base">Personal Information</CardTitle>
                <CardDescription>Your contact and personal details</CardDescription>
              </div>
              {editing === "personal" ? (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setEditing(null)}><X className="h-4 w-4 mr-1" />Cancel</Button>
                  <Button size="sm" onClick={() => saveSection("personal")} disabled={updateMutation.isPending}><Save className="h-4 w-4 mr-1" />{updateMutation.isPending ? "Saving…" : "Save"}</Button>
                </div>
              ) : (
                <Button size="sm" variant="outline" onClick={() => startEdit("personal")}><Edit className="h-4 w-4 mr-1" />Edit</Button>
              )}
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
              <div className="space-y-1.5">
                <Label>Email Address</Label>
                <div className="flex items-center gap-2 py-2">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{profile.email}</span>
                </div>
              </div>
              <Field label="Phone Number" id="phone" value={form.phone} editing={editing === "personal"}
                onChange={(v) => setForm((f) => ({ ...f, phone: v }))} placeholder="+1 (555) 000-0000" />
              <Field label="Date of Birth" id="dob" type="date" value={form.dateOfBirth} editing={editing === "personal"}
                onChange={(v) => setForm((f) => ({ ...f, dateOfBirth: v }))} />
              <div />
              <Field label="Street Address" id="address" value={form.address} editing={editing === "personal"}
                onChange={(v) => setForm((f) => ({ ...f, address: v }))} placeholder="123 Main St" />
              <Field label="City" id="city" value={form.city} editing={editing === "personal"}
                onChange={(v) => setForm((f) => ({ ...f, city: v }))} placeholder="New York" />
              <Field label="Country" id="country" value={form.country} editing={editing === "personal"}
                onChange={(v) => setForm((f) => ({ ...f, country: v }))} placeholder="United States" />

              {editing !== "personal" && (
                <>
                  <div className="sm:col-span-2"><Separator /></div>
                  <div className="space-y-1.5">
                    <Label>Address</Label>
                    <div className="flex items-start gap-2 py-2">
                      <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                      <span className="text-sm">{[profile.address, profile.city, profile.country].filter(Boolean).join(", ") || "Not provided"}</span>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Date of Birth</Label>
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
                <CardTitle className="text-base">Emergency Contact</CardTitle>
                <CardDescription>Who to contact in case of emergency</CardDescription>
              </div>
              {editing === "emergency" ? (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setEditing(null)}><X className="h-4 w-4 mr-1" />Cancel</Button>
                  <Button size="sm" onClick={() => saveSection("emergency")} disabled={updateMutation.isPending}><Save className="h-4 w-4 mr-1" />{updateMutation.isPending ? "Saving…" : "Save"}</Button>
                </div>
              ) : (
                <Button size="sm" variant="outline" onClick={() => startEdit("emergency")}><Edit className="h-4 w-4 mr-1" />Edit</Button>
              )}
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
              <Field label="Contact Name" id="ec-name" value={form.emergencyContactName} editing={editing === "emergency"}
                onChange={(v) => setForm((f) => ({ ...f, emergencyContactName: v }))} placeholder="Jane Doe" />
              <Field label="Phone Number" id="ec-phone" value={form.emergencyContactPhone} editing={editing === "emergency"}
                onChange={(v) => setForm((f) => ({ ...f, emergencyContactPhone: v }))} placeholder="+1 (555) 000-0000" />
              <Field label="Relationship" id="ec-rel" value={form.emergencyContactRelation} editing={editing === "emergency"}
                onChange={(v) => setForm((f) => ({ ...f, emergencyContactRelation: v }))} placeholder="Spouse, Parent, Sibling…" />

              {editing !== "emergency" && (
                <div className="sm:col-span-2 bg-muted/40 rounded-lg p-4 space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <HeartHandshake className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{profile.emergencyContactName || "Not provided"}</span>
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
                <CardTitle className="text-base">Bank Details</CardTitle>
                <CardDescription>Used for payroll disbursement — stored securely</CardDescription>
              </div>
              {editing === "bank" ? (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setEditing(null)}><X className="h-4 w-4 mr-1" />Cancel</Button>
                  <Button size="sm" onClick={() => saveSection("bank")} disabled={updateMutation.isPending}><Save className="h-4 w-4 mr-1" />{updateMutation.isPending ? "Saving…" : "Save"}</Button>
                </div>
              ) : (
                <Button size="sm" variant="outline" onClick={() => startEdit("bank")}><Edit className="h-4 w-4 mr-1" />Edit</Button>
              )}
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
              <Field label="Bank Name" id="bank-name" value={form.bankName} editing={editing === "bank"}
                onChange={(v) => setForm((f) => ({ ...f, bankName: v }))} placeholder="Chase Bank" />
              <Field label="Account Number" id="bank-acc" value={form.bankAccountNumber} editing={editing === "bank"}
                onChange={(v) => setForm((f) => ({ ...f, bankAccountNumber: v }))} placeholder="**** **** 1234" />
              <Field label="Routing / Branch Code" id="bank-branch" value={form.bankBranchCode} editing={editing === "bank"}
                onChange={(v) => setForm((f) => ({ ...f, bankBranchCode: v }))} placeholder="021000021" />

              {editing !== "bank" && (
                <div className="sm:col-span-2 bg-muted/40 rounded-lg p-4 space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <Landmark className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{profile.bankName || "Not provided"}</span>
                  </div>
                  {profile.bankAccountNumber && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <CreditCard className="h-4 w-4" />
                      {"•".repeat(8) + profile.bankAccountNumber.slice(-4)}
                    </div>
                  )}
                  {profile.bankBranchCode && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Globe className="h-4 w-4" />Branch code: {profile.bankBranchCode}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Company Tab (Admin only) ───────────────────────── */}
        {profile?.role === "ADMIN" && (
          <TabsContent value="company">
            <Card className="overflow-hidden transition-all duration-300 hover:shadow-lg border-primary/10">
              <CardHeader className="flex flex-row items-center justify-between pb-3 bg-gradient-to-r from-primary/5 to-transparent">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Building className="h-4 w-4 text-primary" />
                    Company Settings
                  </CardTitle>
                  <CardDescription>Configure your workspace name and branding</CardDescription>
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
                      Cancel
                    </Button>
                    <Button size="sm" onClick={handleSaveCompany}>
                      <Save className="h-4 w-4 mr-1" />
                      Save
                    </Button>
                  </div>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => setIsEditingCompany(true)}>
                    <Edit className="h-4 w-4 mr-1" />
                    Edit
                  </Button>
                )}
              </CardHeader>
              <CardContent className="pt-6 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  {/* Left Column: Logo Upload */}
                  <div className="flex flex-col items-center justify-center space-y-4 p-4 border border-dashed border-border rounded-xl bg-muted/20 relative group">
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Company Logo</Label>
                    
                    <div className="relative h-32 w-32 rounded-xl border border-border bg-background flex items-center justify-center overflow-hidden shadow-inner">
                      {companyForm.logoUrl ? (
                        <img
                          src={companyForm.logoUrl}
                          alt="Company Logo Preview"
                          className="h-full w-full object-contain p-2"
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center text-muted-foreground p-4">
                          <Building className="h-10 w-10 stroke-1 mb-1" />
                          <span className="text-[10px] text-center">No Logo Uploaded</span>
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
                              <span className="text-xs font-medium">Upload Logo</span>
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
                          Allowed: PNG, JPEG, GIF, WebP. Max size: 10MB.
                        </p>
                      </>
                    )}
                  </div>

                  {/* Right Column: Name & Details */}
                  <div className="md:col-span-2 space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="company-name">Company Name</Label>
                      {isEditingCompany ? (
                        <Input
                          id="company-name"
                          type="text"
                          value={companyForm.name}
                          onChange={(e) => setCompanyForm(f => ({ ...f, name: e.target.value }))}
                          placeholder="e.g. Acme Corp"
                          className="max-w-md"
                        />
                      ) : (
                        <p className="text-lg font-semibold text-foreground py-1">
                          {tenantSettings?.name || <span className="text-muted-foreground italic">Not provided</span>}
                        </p>
                      )}
                    </div>

                    <div className="pt-4 border-t border-border/60 grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-xs text-muted-foreground font-medium block">Account Role</span>
                        <span className="font-medium text-foreground">{profile.role}</span>
                      </div>
                      <div>
                        <span className="text-xs text-muted-foreground font-medium block">Account Plan</span>
                        <span className="inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                          Professional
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
                <CardTitle className="text-base flex items-center gap-2"><Download className="h-4 w-4" />Export My Data</CardTitle>
                <CardDescription>Download a copy of all personal data we hold about you (GDPR Article 20)</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  Your export will include: profile information, attendance records, leave requests, and payroll summaries.
                  Bank account numbers are not included in exports.
                </p>
                <Button onClick={() => exportMutation.mutate()} disabled={exportMutation.isPending}>
                  <Download className="h-4 w-4 mr-2" />
                  {exportMutation.isPending ? "Preparing export…" : "Download My Data"}
                </Button>
              </CardContent>
            </Card>

            <Card className="border-destructive/40">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2 text-destructive"><Trash2 className="h-4 w-4" />Right to Erasure</CardTitle>
                <CardDescription>Request deletion of your personal data (GDPR Article 17)</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  This will permanently erase your personal details, attendance history, and leave records.
                  Your account will remain active but stripped of personal information. This action cannot be undone.
                </p>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" disabled={eraseMutation.isPending}>
                      <Trash2 className="h-4 w-4 mr-2" />
                      {eraseMutation.isPending ? "Erasing…" : "Erase My Personal Data"}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This will permanently delete your phone number, address, date of birth, emergency contact,
                        bank details, attendance records, and leave history. This cannot be undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction className="bg-destructive hover:bg-destructive/90" onClick={() => eraseMutation.mutate()}>
                        Yes, erase my data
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
