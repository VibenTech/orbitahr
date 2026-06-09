"use client"

import { useState, useMemo } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"
import {
  Globe,
  Building2,
  ShieldCheck,
  FileCheck,
  Coins,
  Plus,
  Check,
  AlertTriangle,
  Users,
  Calendar,
  FileText,
  UserCheck,
  Upload,
  Info,
  Clock,
  ArrowRight,
  TrendingUp,
  ShieldAlert,
  Loader2,
  ExternalLink
} from "lucide-react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { TableSkeleton } from "@/components/ui/skeletons"
import { Switch } from "@/components/ui/switch"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"

import { apiClient } from "@/lib/api"
import { useUser } from "@/lib/stores/auth-store"
import { useEmployeesRollup } from "@/lib/hooks/use-employees"

// Currency conversion rate lookup (corporate base: USD)
const EXCHANGE_RATES: Record<string, number> = {
  USD: 1.0,
  EUR: 1.08,
  GBP: 1.27,
  CAD: 0.73,
  AUD: 0.66,
  INR: 0.012,
  SGD: 0.74,
  JPY: 0.0064,
}

function ComplianceDashboardContent() {
  const { t } = useTranslation()
  const user = useUser()
  const queryClient = useQueryClient()
  const isHROrAdmin = user?.role === "ADMIN" || user?.role === "HR"

  // ── 1. Fetching State Queries ──
  const { data: employees = [], isLoading: employeesLoading } = useEmployeesRollup()

  const { data: entities = [], isLoading: entitiesLoading, refetch: refetchEntities } = useQuery({
    queryKey: ["legalEntities"],
    queryFn: async () => {
      const res = await apiClient.getLegalEntities()
      if (!res.success) throw new Error(res.message)
      return res.data || []
    }
  })

  const { data: visas = [], isLoading: visasLoading, refetch: refetchVisas } = useQuery({
    queryKey: ["workVisas"],
    queryFn: async () => {
      const res = await apiClient.getWorkVisas(
        isHROrAdmin ? {} : { userId: user?.id }
      )
      if (!res.success) throw new Error(res.message)
      return res.data || []
    }
  })

  const { data: gdprRequests = [], isLoading: gdprLoading, refetch: refetchGdpr } = useQuery({
    queryKey: ["gdprRequests"],
    queryFn: async () => {
      if (!isHROrAdmin) {
        // Employees can only see their own (or we fetch all and filter client side)
        const res = await apiClient.getGdprRequests()
        if (!res.success) throw new Error(res.message)
        return (res.data || []).filter((r: any) => r.userId === user?.id)
      }
      const res = await apiClient.getGdprRequests()
      if (!res.success) throw new Error(res.message)
      return res.data || []
    }
  })

  const [selectedRuleCountry, setSelectedRuleCountry] = useState<string>("United States")

  const { data: rules = [], isLoading: rulesLoading, refetch: refetchRules } = useQuery({
    queryKey: ["complianceRules", selectedRuleCountry],
    queryFn: async () => {
      const res = await apiClient.getComplianceRules(selectedRuleCountry)
      if (!res.success) throw new Error(res.message)
      return res.data || []
    },
    enabled: !!selectedRuleCountry
  })

  const { data: taxForms = [], isLoading: taxLoading, refetch: refetchTax } = useQuery({
    queryKey: ["taxForms", user?.id],
    queryFn: async () => {
      const res = await apiClient.getTaxForms(isHROrAdmin ? undefined : user?.id)
      if (!res.success) throw new Error(res.message)
      return res.data || []
    }
  })

  // ── 2. Mutation Hooks ──
  const createEntityMutation = useMutation({
    mutationFn: (body: any) => apiClient.createLegalEntity(body),
    onSuccess: () => {
      toast.success(t("compliance.toast.entity_created", "Legal entity created successfully"))
      queryClient.invalidateQueries({ queryKey: ["legalEntities"] })
      setNewEntityOpen(false)
      resetEntityForm()
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to create legal entity")
    }
  })

  const assignEmployeeMutation = useMutation({
    mutationFn: ({ userId, legalEntityId }: { userId: string; legalEntityId: string | null }) =>
      apiClient.assignEmployeeEntity(userId, legalEntityId),
    onSuccess: () => {
      toast.success(t("compliance.toast.employee_assigned", "Employee assigned to entity successfully"))
      queryClient.invalidateQueries({ queryKey: ["legalEntities"] })
      queryClient.invalidateQueries({ queryKey: ["employees"] })
      setAssignOpen(false)
      setSelectedEmpForAssign("")
      setSelectedEntityForAssign("")
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to assign employee")
    }
  })

  const createVisaMutation = useMutation({
    mutationFn: (body: any) => apiClient.createWorkVisa(body),
    onSuccess: () => {
      toast.success(t("compliance.toast.visa_created", "Work visa logged successfully"))
      queryClient.invalidateQueries({ queryKey: ["workVisas"] })
      setNewVisaOpen(false)
      resetVisaForm()
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to track visa")
    }
  })

  const updateVisaMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: any }) => apiClient.updateWorkVisa(id, body),
    onSuccess: () => {
      toast.success(t("compliance.toast.visa_updated", "Work visa updated successfully"))
      queryClient.invalidateQueries({ queryKey: ["workVisas"] })
      setEditVisaOpen(false)
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to update visa")
    }
  })

  const createGdprMutation = useMutation({
    mutationFn: (body: any) => apiClient.createGdprRequest(body),
    onSuccess: () => {
      toast.success(t("compliance.toast.gdpr_created", "GDPR request submitted successfully"))
      queryClient.invalidateQueries({ queryKey: ["gdprRequests"] })
      setNewGdprOpen(false)
      setGdprNotes("")
      setGdprType("ACCESS")
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to submit request")
    }
  })

  const processGdprMutation = useMutation({
    mutationFn: (id: string) => apiClient.processGdprRequest(id),
    onSuccess: () => {
      toast.success(t("compliance.toast.gdpr_processed", "GDPR deletion scrub completed successfully"))
      queryClient.invalidateQueries({ queryKey: ["gdprRequests"] })
      queryClient.invalidateQueries({ queryKey: ["employees"] })
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to process request")
    }
  })

  const toggleRuleMutation = useMutation({
    mutationFn: (id: string) => apiClient.toggleComplianceRule(id),
    onSuccess: () => {
      toast.success(t("compliance.toast.rule_toggled", "Rule compliance state updated"))
      queryClient.invalidateQueries({ queryKey: ["complianceRules", selectedRuleCountry] })
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to toggle rule")
    }
  })

  const submitTaxMutation = useMutation({
    mutationFn: (body: any) => apiClient.submitTaxForm(body),
    onSuccess: () => {
      toast.success(t("compliance.toast.tax_submitted", "Tax form submitted successfully"))
      queryClient.invalidateQueries({ queryKey: ["taxForms", user?.id] })
      setNewTaxOpen(false)
      setTaxFormName("")
      setTaxYear(new Date().getFullYear())
      setTaxFileUrl("")
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to submit tax form")
    }
  })

  // ── 3. Modals & Forms State ──
  const [newEntityOpen, setNewEntityOpen] = useState(false)
  const [entityName, setEntityName] = useState("")
  const [entityCountry, setEntityCountry] = useState("")
  const [entityCurrency, setEntityCurrency] = useState("USD")
  const [entityTaxId, setEntityTaxId] = useState("")
  const [entityRegNum, setEntityRegNum] = useState("")
  const [entityAddress, setEntityAddress] = useState("")

  const [assignOpen, setAssignOpen] = useState(false)
  const [selectedEmpForAssign, setSelectedEmpForAssign] = useState("")
  const [selectedEntityForAssign, setSelectedEntityForAssign] = useState("")

  const [newVisaOpen, setNewVisaOpen] = useState(false)
  const [visaUserId, setVisaUserId] = useState("")
  const [visaType, setVisaType] = useState("")
  const [visaNumber, setVisaNumber] = useState("")
  const [visaIssueDate, setVisaIssueDate] = useState("")
  const [visaExpiryDate, setVisaExpiryDate] = useState("")
  const [visaStatus, setVisaStatus] = useState("ACTIVE")
  const [visaCountry, setVisaCountry] = useState("")
  const [visaDocUrl, setVisaDocUrl] = useState("")

  const [editVisaOpen, setEditVisaOpen] = useState(false)
  const [selectedVisaForEdit, setSelectedVisaForEdit] = useState<any>(null)

  const [newGdprOpen, setNewGdprOpen] = useState(false)
  const [gdprType, setGdprType] = useState("ACCESS")
  const [gdprNotes, setGdprNotes] = useState("")

  const [newTaxOpen, setNewTaxOpen] = useState(false)
  const [taxFormName, setTaxFormName] = useState("")
  const [taxYear, setTaxYear] = useState<number>(new Date().getFullYear())
  const [taxFileUrl, setTaxFileUrl] = useState("")

  // Form Reset Helpers
  const resetEntityForm = () => {
    setEntityName("")
    setEntityCountry("")
    setEntityCurrency("USD")
    setEntityTaxId("")
    setEntityRegNum("")
    setEntityAddress("")
  }

  const resetVisaForm = () => {
    setVisaUserId("")
    setVisaType("")
    setVisaNumber("")
    setVisaIssueDate("")
    setVisaExpiryDate("")
    setVisaStatus("ACTIVE")
    setVisaCountry("")
    setVisaDocUrl("")
  }

  // ── 4. Calculated Metrics (Dashboard Cards) ──
  const totalEntities = entities.length

  const expiringVisasCount = useMemo(() => {
    const ninetyDays = 90 * 24 * 60 * 60 * 1000
    const now = new Date().getTime()
    return visas.filter((v: any) => {
      const exp = new Date(v.expiryDate).getTime()
      return exp > now && (exp - now) <= ninetyDays
    }).length
  }, [visas])

  const pendingGdprCount = useMemo(() => {
    return gdprRequests.filter((r: any) => r.status === "PENDING").length
  }, [gdprRequests])

  const checklistCompletion = useMemo(() => {
    if (rules.length === 0) return { pct: 0, completed: 0, total: 0 }
    const completed = rules.filter((r: any) => r.isCompleted).length
    return {
      pct: Math.round((completed / rules.length) * 100),
      completed,
      total: rules.length
    }
  }, [rules])

  // Headcount + Compensations with currency exchange (Multi-currency summary)
  // Assuming a mock base salary rollup to show currency conversions.
  const entitiesMetrics = useMemo(() => {
    return entities.map((ent: any) => {
      const headcount = ent.users?.length || 0
      const localRate = EXCHANGE_RATES[ent.currency] || 1.0
      // Assign a mock payroll amount per headcount (e.g. 5000 units of local currency monthly)
      const mockMonthlyPayrollLocal = headcount * 6000
      const mockMonthlyPayrollUSD = mockMonthlyPayrollLocal * localRate

      return {
        ...ent,
        headcount,
        mockPayrollLocal: mockMonthlyPayrollLocal,
        mockPayrollUSD: mockMonthlyPayrollUSD,
      }
    })
  }, [entities])

  const totalUSDPayroll = useMemo(() => {
    return entitiesMetrics.reduce((sum, item) => sum + item.mockPayrollUSD, 0)
  }, [entitiesMetrics])

  return (
    <div className="space-y-6 pt-2 pb-12">
      {/* Page Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-indigo-900 via-purple-900 to-slate-900 p-6 sm:p-8 text-white shadow-xl">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px] opacity-20" />
        <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-3">
              <Globe className="h-8 w-8 text-indigo-400 animate-pulse" />
              {t("compliance.title", "Global Compliance & Entities")}
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              {t(
                "compliance.subtitle",
                "Manage multiple regional entities, track employee visas, process GDPR erasure requests, and monitor country-specific labor regulations."
              )}
            </p>
          </div>
          {isHROrAdmin && (
            <div className="flex flex-wrap gap-3">
              <Button
                onClick={() => setNewEntityOpen(true)}
                className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium border border-indigo-400/20 shadow-lg"
              >
                <Plus className="mr-2 h-4 w-4" />
                {t("compliance.entities.new_entity", "New Legal Entity")}
              </Button>
              <Button
                onClick={() => setAssignOpen(true)}
                variant="outline"
                className="bg-slate-800/80 hover:bg-slate-700/80 text-white border-slate-700 shadow-md"
              >
                <UserCheck className="mr-2 h-4 w-4 text-indigo-400" />
                {t("compliance.entities.assign_employee", "Assign Employee")}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Entities Card */}
        <Card className="relative overflow-hidden border-indigo-100/40 bg-slate-900/5 dark:bg-slate-900/40 backdrop-blur-md hover:shadow-lg transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs sm:text-sm font-semibold text-slate-500 uppercase tracking-wider">
              {t("compliance.entities.title", "Legal Entities")}
            </CardTitle>
            <Building2 className="h-5 w-5 text-indigo-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tracking-tight">{totalEntities}</div>
            <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {t("compliance.entities.active_count", "Active registered entities")}
            </p>
          </CardContent>
        </Card>

        {/* Visas Card */}
        <Card className="relative overflow-hidden border-indigo-100/40 bg-slate-900/5 dark:bg-slate-900/40 backdrop-blur-md hover:shadow-lg transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs sm:text-sm font-semibold text-slate-500 uppercase tracking-wider">
              {t("compliance.visas.title", "Visas & Immigration")}
            </CardTitle>
            <ShieldAlert className="h-5 w-5 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tracking-tight">{visas.length}</div>
            {expiringVisasCount > 0 ? (
              <div className="text-xs text-amber-600 dark:text-amber-400 mt-1 font-semibold flex items-center gap-1 animate-pulse">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                {expiringVisasCount} {t("compliance.visas.expiring_soon", "Expiring Soon")}
              </div>
            ) : (
              <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {t("compliance.visas.compliant", "All visas up to date")}
              </p>
            )}
          </CardContent>
        </Card>

        {/* GDPR Card */}
        <Card className="relative overflow-hidden border-indigo-100/40 bg-slate-900/5 dark:bg-slate-900/40 backdrop-blur-md hover:shadow-lg transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs sm:text-sm font-semibold text-slate-500 uppercase tracking-wider">
              {t("compliance.gdpr.title", "GDPR Portal")}
            </CardTitle>
            <ShieldCheck className="h-5 w-5 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tracking-tight">{gdprRequests.length}</div>
            {pendingGdprCount > 0 ? (
              <div className="text-xs text-indigo-600 dark:text-indigo-400 mt-1 font-semibold flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-indigo-500" />
                {pendingGdprCount} {t("compliance.gdpr.pending", "Pending Requests")}
              </div>
            ) : (
              <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {t("compliance.gdpr.no_action", "Zero pending actions")}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Rules Card */}
        <Card className="relative overflow-hidden border-indigo-100/40 bg-slate-900/5 dark:bg-slate-900/40 backdrop-blur-md hover:shadow-lg transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs sm:text-sm font-semibold text-slate-500 uppercase tracking-wider">
              {t("compliance.rules.title", "Labor Regulations")}
            </CardTitle>
            <FileCheck className="h-5 w-5 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tracking-tight">
              {checklistCompletion.pct}%
            </div>
            <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-purple-500" />
              {checklistCompletion.completed}/{checklistCompletion.total} {t("compliance.rules.completed", "rules compliant")}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Tabs Panel */}
      <Tabs defaultValue="entities" className="space-y-6">
        <TabsList className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex flex-wrap gap-1 md:w-fit">
          <TabsTrigger value="entities" className="rounded-lg py-2 text-sm font-medium">
            <Building2 className="mr-2 h-4 w-4" />
            {t("compliance.tabs.entities", "Legal Entities")}
          </TabsTrigger>
          <TabsTrigger value="visas" className="rounded-lg py-2 text-sm font-medium">
            <ShieldAlert className="mr-2 h-4 w-4" />
            {t("compliance.tabs.visas", "Visas & Immigration")}
          </TabsTrigger>
          <TabsTrigger value="gdpr" className="rounded-lg py-2 text-sm font-medium">
            <ShieldCheck className="mr-2 h-4 w-4" />
            {t("compliance.tabs.gdpr", "GDPR Rights Center")}
          </TabsTrigger>
          <TabsTrigger value="rules" className="rounded-lg py-2 text-sm font-medium">
            <FileCheck className="mr-2 h-4 w-4" />
            {t("compliance.tabs.rules", "Labor Regulations")}
          </TabsTrigger>
          <TabsTrigger value="tax" className="rounded-lg py-2 text-sm font-medium">
            <FileText className="mr-2 h-4 w-4" />
            {t("compliance.tabs.tax", "Tax Documents")}
          </TabsTrigger>
        </TabsList>

        {/* ── Tabs Content: Legal Entities ── */}
        <TabsContent value="entities" className="space-y-6">
          {entitiesLoading ? (
            <TableSkeleton rows={4} cols={5} />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Entity Cards Grid */}
              <div className="lg:col-span-2 space-y-4">
                {entities.length === 0 ? (
                  <Card className="text-center py-8">
                    <CardContent className="space-y-3">
                      <Building2 className="h-12 w-12 text-slate-300 mx-auto" />
                      <h3 className="text-lg font-semibold">{t("compliance.entities.no_entities", "No Legal Entities Registered")}</h3>
                      <p className="text-slate-400 text-sm">{t("compliance.entities.get_started", "Add your first legal entity to manage local entities and multi-currency payroll.")}</p>
                    </CardContent>
                  </Card>
                ) : (
                  entities.map((entity: any) => (
                    <Card key={entity.id} className="overflow-hidden hover:shadow-md transition-shadow">
                      <CardHeader className="bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-100/50 dark:border-slate-800/50">
                        <div className="flex items-center justify-between">
                          <div className="space-y-1">
                            <CardTitle className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                              {entity.name}
                              <Badge className="bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 border-indigo-200">
                                {entity.country}
                              </Badge>
                            </CardTitle>
                            <CardDescription className="text-xs">
                              {t("compliance.entities.taxId", "Tax ID")}: {entity.taxId} | {t("compliance.entities.regNum", "Reg Number")}: {entity.registrationNumber}
                            </CardDescription>
                          </div>
                          <div className="text-right">
                            <Badge variant="outline" className="text-xs border-indigo-400/40 text-indigo-700 dark:text-indigo-400 font-semibold px-2 py-1 flex items-center gap-1">
                              <Coins className="h-3.5 w-3.5" />
                              {entity.currency}
                            </Badge>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-4 space-y-4">
                        {entity.address && (
                          <div className="text-xs text-slate-400">
                            <strong className="text-slate-600 dark:text-slate-300">{t("compliance.entities.address", "Address")}:</strong> {entity.address}
                          </div>
                        )}

                        <div className="space-y-2">
                          <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                            {t("compliance.entities.assigned_employees", "Assigned Employees")} ({entity.users?.length || 0})
                          </h4>
                          {entity.users?.length > 0 ? (
                            <div className="flex flex-wrap gap-2">
                              {entity.users.map((emp: any) => (
                                <Badge key={emp.id} variant="secondary" className="px-2.5 py-1 text-xs bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                  {emp.firstName} {emp.lastName}
                                  <span className="text-[10px] text-slate-400 ml-1.5">({emp.role})</span>
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-slate-400 italic">
                              {t("compliance.entities.no_employees", "No employees assigned to this entity yet.")}
                            </p>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>

              {/* Multi-Currency Payroll Visualization */}
              <div className="space-y-6">
                <Card className="bg-gradient-to-br from-indigo-950 to-slate-900 text-white border-0 shadow-lg relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4 opacity-10">
                    <Coins className="h-24 w-24" />
                  </div>
                  <CardHeader>
                    <CardTitle className="text-md font-semibold flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-indigo-400" />
                      Multi-Country Currency Dashboard
                    </CardTitle>
                    <CardDescription className="text-indigo-200 text-xs">
                      Corporate conversions rollup (Corporate Base: USD)
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-1">
                      <span className="text-xs text-indigo-300">Estimated Monthly Compensation Total</span>
                      <div className="text-3xl font-extrabold tracking-tight">
                        ${totalUSDPayroll.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
                      </div>
                    </div>

                    <div className="h-px bg-indigo-800/50" />

                    <div className="space-y-3">
                      <h4 className="text-xs font-semibold uppercase text-indigo-300 tracking-wider">Entity Financial Rollup</h4>
                      {entitiesMetrics.map((item) => (
                        <div key={item.id} className="flex justify-between items-center text-xs">
                          <div>
                            <span className="font-medium">{item.name}</span>
                            <div className="text-[10px] text-indigo-300">{item.headcount} employees</div>
                          </div>
                          <div className="text-right">
                            <div className="font-bold">
                              {item.mockPayrollLocal.toLocaleString()} {item.currency}
                            </div>
                            <div className="text-[10px] text-indigo-400">
                              ≈ ${item.mockPayrollUSD.toLocaleString(undefined, { maximumFractionDigits: 0 })} USD
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Helpful info */}
                <Card className="border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 p-4">
                  <div className="flex gap-3">
                    <Info className="h-5 w-5 text-indigo-500 shrink-0" />
                    <div className="space-y-1">
                      <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">Currency Alignment</h4>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Assigning an employee to a legal entity automatically updates their system currency to align with that entity's local operating currency, simplifying multi-currency payroll calculations.
                      </p>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          )}
        </TabsContent>

        {/* ── Tabs Content: Visas & Immigration ── */}
        <TabsContent value="visas" className="space-y-6">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <CardTitle>{t("compliance.visas.title", "Immigration & Work Visas")}</CardTitle>
                <CardDescription>
                  Track work authorization documents, validation statuses, and expiry alerts for non-native employees.
                </CardDescription>
              </div>
              {isHROrAdmin && (
                <Button onClick={() => setNewVisaOpen(true)} size="sm">
                  <Plus className="mr-2 h-4 w-4" />
                  {t("compliance.visas.new_visa", "Track Work Visa")}
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {visasLoading ? (
                <TableSkeleton rows={4} cols={6} />
              ) : visas.length === 0 ? (
                <div className="text-center py-8">
                  <ShieldAlert className="h-12 w-12 text-slate-300 mx-auto mb-2" />
                  <p className="text-slate-400 text-sm">
                    {t("compliance.visas.no_visas", "No work visas currently tracked.")}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Employee</TableHead>
                        <TableHead>{t("compliance.visas.visa_type", "Visa Type")}</TableHead>
                        <TableHead>{t("compliance.visas.visa_number", "Visa Number")}</TableHead>
                        <TableHead>{t("compliance.visas.issuing_country", "Issuing Country")}</TableHead>
                        <TableHead>{t("compliance.visas.expiry_date", "Expiry Date")}</TableHead>
                        <TableHead>{t("compliance.visas.status", "Visa Status")}</TableHead>
                        <TableHead>Alerts</TableHead>
                        {isHROrAdmin && <TableHead className="text-right">Actions</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {visas.map((visa: any) => {
                        const isExpiring = (() => {
                          const ninetyDays = 90 * 24 * 60 * 60 * 1000
                          const now = new Date().getTime()
                          const exp = new Date(visa.expiryDate).getTime()
                          return exp > now && (exp - now) <= ninetyDays
                        })()

                        return (
                          <TableRow key={visa.id}>
                            <TableCell className="font-semibold text-slate-700 dark:text-slate-300">
                              {visa.user ? `${visa.user.firstName} ${visa.user.lastName}` : "Unknown"}
                            </TableCell>
                            <TableCell>{visa.visaType}</TableCell>
                            <TableCell className="font-mono text-xs">{visa.visaNumber}</TableCell>
                            <TableCell>{visa.issuingCountry}</TableCell>
                            <TableCell className="whitespace-nowrap">
                              {new Date(visa.expiryDate).toLocaleDateString(undefined, {
                                year: "numeric",
                                month: "short",
                                day: "numeric"
                              })}
                            </TableCell>
                            <TableCell>
                              <Badge className={
                                visa.status === "ACTIVE" ? "bg-green-50 text-green-700 border-green-200" :
                                visa.status === "PENDING" ? "bg-amber-50 text-amber-700 border-amber-200" :
                                "bg-red-50 text-red-700 border-red-200"
                              }>
                                {visa.status}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {isExpiring ? (
                                <Badge className="bg-rose-50 text-rose-700 border-rose-200 animate-pulse flex items-center gap-1 w-fit">
                                  <AlertTriangle className="h-3 w-3 text-rose-500" />
                                  {t("compliance.visas.alert_90_days", "Expires within 90 days!")}
                                </Badge>
                              ) : (
                                <span className="text-xs text-slate-400">-</span>
                              )}
                            </TableCell>
                            {isHROrAdmin && (
                              <TableCell className="text-right">
                                <div className="flex justify-end gap-2">
                                  {visa.documentUrl && (
                                    <Button variant="ghost" size="sm" asChild>
                                      <a href={visa.documentUrl} target="_blank" rel="noopener noreferrer">
                                        <ExternalLink className="h-4 w-4" />
                                      </a>
                                    </Button>
                                  )}
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      setSelectedVisaForEdit(visa)
                                      setEditVisaOpen(true)
                                    }}
                                  >
                                    Edit
                                  </Button>
                                </div>
                              </TableCell>
                            )}
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Alert Notification Note */}
          <Alert className="border-amber-100 bg-amber-50/40 text-amber-900 dark:bg-amber-950/20 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            <AlertTitle>Visa Renewal Warnings</AlertTitle>
            <AlertDescription className="text-xs">
              Visa expiration alerts are sent automatically via in-app notifications and email alerts to both the affected employee and the HR/Admin system coordinators starting exactly 90 days before the document expiry date.
            </AlertDescription>
          </Alert>
        </TabsContent>

        {/* ── Tabs Content: GDPR Compliance Portal ── */}
        <TabsContent value="gdpr" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>{t("compliance.gdpr.title", "GDPR Rights Center")}</CardTitle>
                  <CardDescription>
                    Review employee requests to exercise data protection rights under EU General Data Protection Regulation regulations.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {gdprLoading ? (
                    <TableSkeleton rows={3} cols={5} />
                  ) : gdprRequests.length === 0 ? (
                    <div className="text-center py-8">
                      <ShieldCheck className="h-12 w-12 text-slate-300 mx-auto mb-2" />
                      <p className="text-slate-400 text-sm">
                        {t("compliance.gdpr.no_requests", "No GDPR requests logged.")}
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-md border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Subject Email</TableHead>
                            <TableHead>{t("compliance.gdpr.request_type", "Request Type")}</TableHead>
                            <TableHead>{t("compliance.gdpr.status", "Status")}</TableHead>
                            <TableHead>Created At</TableHead>
                            <TableHead>Completed At</TableHead>
                            {isHROrAdmin && <TableHead className="text-right">Actions</TableHead>}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {gdprRequests.map((request: any) => (
                            <TableRow key={request.id}>
                              <TableCell className="font-semibold text-slate-700 dark:text-slate-300">
                                {request.userEmail}
                              </TableCell>
                              <TableCell>
                                <Badge variant="outline">
                                  {request.requestType === "DELETE" && t("compliance.gdpr.right_to_be_forgotten", "DELETE / Forget")}
                                  {request.requestType === "EXPORT" && t("compliance.gdpr.export", "EXPORT / Portability")}
                                  {request.requestType === "ACCESS" && t("compliance.gdpr.access", "ACCESS / View")}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <Badge className={
                                  request.status === "COMPLETED" ? "bg-green-50 text-green-700 border-green-200" :
                                  "bg-indigo-50 text-indigo-700 border-indigo-200"
                                }>
                                  {request.status}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-xs">
                                {new Date(request.createdAt).toLocaleDateString()}
                              </TableCell>
                              <TableCell className="text-xs">
                                {request.completedAt ? new Date(request.completedAt).toLocaleDateString() : "-"}
                              </TableCell>
                              {isHROrAdmin && (
                                <TableCell className="text-right">
                                  {request.status !== "COMPLETED" && (
                                    <Button
                                      size="sm"
                                      variant="default"
                                      className="bg-emerald-600 hover:bg-emerald-500"
                                      onClick={() => processGdprMutation.mutate(request.id)}
                                      disabled={processGdprMutation.isPending}
                                    >
                                      {processGdprMutation.isPending ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                      ) : (
                                        t("compliance.gdpr.process", "Process Request")
                                      )}
                                    </Button>
                                  )}
                                </TableCell>
                              )}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* GDPR Self Service Submissions */}
            <div className="space-y-6">
              <Card className="border-indigo-100 bg-slate-50/50 dark:bg-slate-950/20">
                <CardHeader>
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-indigo-500" />
                    {t("compliance.gdpr.new_request", "Submit GDPR Request")}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Log a personal privacy request to view, export, or permanently erase your profile record from global repositories.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1">
                    <Label className="text-xs">{t("compliance.gdpr.request_type", "Request Type")}</Label>
                    <Select value={gdprType} onValueChange={setGdprType}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ACCESS">{t("compliance.gdpr.access", "Access Information details (ACCESS)")}</SelectItem>
                        <SelectItem value="EXPORT">{t("compliance.gdpr.export", "Export personal data copy (PORTABILITY)")}</SelectItem>
                        <SelectItem value="DELETE">{t("compliance.gdpr.right_to_be_forgotten", "Right to be forgotten (DELETE)")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">{t("compliance.gdpr.notes", "Notes")}</Label>
                    <Textarea
                      placeholder="Add any specific context or specifications..."
                      value={gdprNotes}
                      onChange={(e) => setGdprNotes(e.target.value)}
                      rows={3}
                      className="text-xs"
                    />
                  </div>

                  {gdprType === "DELETE" && (
                    <Alert variant="destructive" className="py-2 text-xs">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertTitle className="text-xs font-bold">Caution</AlertTitle>
                      <AlertDescription className="text-[11px]">
                        {t("compliance.gdpr.delete_warning", "Scrubbing this record is permanent and anonymizes all employee details.")} Relational history (payroll, reviews, timesheets) will be preserved with names scrubbed to "Anonymized Employee" to maintain data integrity.
                      </AlertDescription>
                    </Alert>
                  )}

                  <Button
                    className="w-full text-xs"
                    onClick={() => createGdprMutation.mutate({ requestType: gdprType, notes: gdprNotes })}
                    disabled={createGdprMutation.isPending}
                  >
                    {createGdprMutation.isPending && <Loader2 className="mr-2 h-3 w-3 animate-spin" />}
                    Submit Request
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* ── Tabs Content: Labor Compliance Rules ── */}
        <TabsContent value="rules" className="space-y-6">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
              <div>
                <CardTitle>{t("compliance.rules.title", "Local Labor Compliance Rules")}</CardTitle>
                <CardDescription>
                  Verify compliance checklists and statutory guidelines automatically preseeded for different operating regions.
                </CardDescription>
              </div>
              <div className="w-56">
                <Select value={selectedRuleCountry} onValueChange={setSelectedRuleCountry}>
                  <SelectTrigger>
                    <SelectValue placeholder={t("compliance.rules.select_country", "Select Country")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="United States">United States</SelectItem>
                    <SelectItem value="United Kingdom">United Kingdom</SelectItem>
                    <SelectItem value="Germany">Germany</SelectItem>
                    <SelectItem value="France">France</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent className="pt-6">
              {rulesLoading ? (
                <div className="space-y-3">
                  <div className="h-8 bg-slate-100 rounded animate-pulse" />
                  <div className="h-8 bg-slate-100 rounded animate-pulse" />
                  <div className="h-8 bg-slate-100 rounded animate-pulse" />
                </div>
              ) : rules.length === 0 ? (
                <p className="text-slate-400 text-sm text-center py-6">
                  {t("compliance.rules.no_rules", "Select a country to view local labor requirements.")}
                </p>
              ) : (
                <div className="space-y-4">
                  {rules.map((rule: any) => (
                    <div
                      key={rule.id}
                      className="flex items-start justify-between gap-4 p-4 rounded-xl border border-slate-100 dark:border-slate-850 hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-800 dark:text-slate-200 text-sm">{rule.title}</span>
                          <Badge className={rule.isCompleted ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-600"}>
                            {rule.isCompleted ? t("compliance.rules.completed", "Compliant") : t("compliance.rules.pending", "Pending Check")}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-400 max-w-2xl">{rule.description}</p>
                      </div>

                      <div className="flex items-center">
                        <Switch
                          checked={rule.isCompleted}
                          onCheckedChange={() => {
                            if (isHROrAdmin) {
                              toggleRuleMutation.mutate(rule.id)
                            } else {
                              toast.error("Only HR and Admin roles can update rule completion states.")
                            }
                          }}
                          disabled={!isHROrAdmin || toggleRuleMutation.isPending}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Tabs Content: International Tax Declarations ── */}
        <TabsContent value="tax" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle>{t("compliance.tax.title", "International Tax Declarations")}</CardTitle>
                  <CardDescription>
                    Review employee tax withholding forms and local residency declarations (e.g. W-8BEN, P60, W-9).
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {taxLoading ? (
                    <TableSkeleton rows={3} cols={4} />
                  ) : taxForms.length === 0 ? (
                    <div className="text-center py-8">
                      <FileText className="h-12 w-12 text-slate-300 mx-auto mb-2" />
                      <p className="text-slate-400 text-sm">
                        {t("compliance.tax.no_forms", "No tax forms currently submitted.")}
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-md border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>{t("compliance.tax.form_name", "Form Name")}</TableHead>
                            <TableHead>{t("compliance.tax.tax_year", "Tax Year")}</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>{t("compliance.tax.submitted_at", "Submitted At")}</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {taxForms.map((form: any) => (
                            <TableRow key={form.id}>
                              <TableCell className="font-semibold text-slate-700 dark:text-slate-350">{form.formName}</TableCell>
                              <TableCell>{form.taxYear}</TableCell>
                              <TableCell>
                                <Badge className="bg-green-50 text-green-700 border-green-200">
                                  {form.status}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-xs">
                                {new Date(form.submittedAt).toLocaleDateString()}
                              </TableCell>
                              <TableCell className="text-right">
                                {form.fileUrl && (
                                  <Button size="sm" variant="ghost" asChild>
                                    <a href={form.fileUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs">
                                      View Document
                                      <ExternalLink className="h-3 w-3" />
                                    </a>
                                  </Button>
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Tax Form Submission Form */}
            <div className="space-y-6">
              <Card className="border-indigo-100 bg-slate-50/50 dark:bg-slate-950/20">
                <CardHeader>
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <Upload className="h-4 w-4 text-indigo-500" />
                    {t("compliance.tax.submit_form", "Submit Tax Form")}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    File a new declaration or withholding update.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1">
                    <Label className="text-xs">{t("compliance.tax.form_name", "Form Name")}</Label>
                    <Select value={taxFormName} onValueChange={setTaxFormName}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose Form Type..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="W-8BEN">W-8BEN (Certificate of Foreign Status)</SelectItem>
                        <SelectItem value="W-9">W-9 (Request for Taxpayer TIN)</SelectItem>
                        <SelectItem value="P60">P60 (End of Year Tax Certificate)</SelectItem>
                        <SelectItem value="W-4">W-4 (Employee's Withholding Certificate)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">{t("compliance.tax.tax_year", "Tax Year")}</Label>
                    <Input
                      type="number"
                      value={taxYear}
                      onChange={(e) => setTaxYear(parseInt(e.target.value))}
                      className="text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">Document URL / Link</Label>
                    <Input
                      type="url"
                      placeholder="https://example.com/form.pdf"
                      value={taxFileUrl}
                      onChange={(e) => setTaxFileUrl(e.target.value)}
                      className="text-xs"
                    />
                  </div>

                  <Button
                    className="w-full text-xs"
                    onClick={() => submitTaxMutation.mutate({ formName: taxFormName, taxYear, fileUrl: taxFileUrl })}
                    disabled={submitTaxMutation.isPending || !taxFormName || !taxFileUrl}
                  >
                    {submitTaxMutation.isPending && <Loader2 className="mr-2 h-3 w-3 animate-spin" />}
                    Submit Declaration
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* ── Dialog 1: New Legal Entity ── */}
      <Dialog open={newEntityOpen} onOpenChange={setNewEntityOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("compliance.entities.new_entity", "New Legal Entity")}</DialogTitle>
            <DialogDescription>
              Create a new legal entity representation for international accounting and operations.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label>{t("compliance.entities.name", "Entity Name")}</Label>
              <Input
                placeholder="WorkSyncPro EU Ltd"
                value={entityName}
                onChange={(e) => setEntityName(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>{t("compliance.entities.country", "Country")}</Label>
                <Input
                  placeholder="France"
                  value={entityCountry}
                  onChange={(e) => setEntityCountry(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>{t("compliance.entities.currency", "Local Currency")}</Label>
                <Select value={entityCurrency} onValueChange={setEntityCurrency}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">USD ($)</SelectItem>
                    <SelectItem value="EUR">EUR (€)</SelectItem>
                    <SelectItem value="GBP">GBP (£)</SelectItem>
                    <SelectItem value="CAD">CAD ($)</SelectItem>
                    <SelectItem value="INR">INR (₹)</SelectItem>
                    <SelectItem value="SGD">SGD ($)</SelectItem>
                    <SelectItem value="JPY">JPY (¥)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>{t("compliance.entities.taxId", "Tax / VAT ID")}</Label>
                <Input
                  placeholder="FR12345678"
                  value={entityTaxId}
                  onChange={(e) => setEntityTaxId(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>{t("compliance.entities.regNum", "Registration Number")}</Label>
                <Input
                  placeholder="RC-998877"
                  value={entityRegNum}
                  onChange={(e) => setEntityRegNum(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>{t("compliance.entities.address", "Corporate Address")}</Label>
              <Textarea
                placeholder="12 Rue de la Paix, Paris, France"
                value={entityAddress}
                onChange={(e) => setEntityAddress(e.target.value)}
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewEntityOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => createEntityMutation.mutate({
                name: entityName,
                country: entityCountry,
                currency: entityCurrency,
                taxId: entityTaxId,
                registrationNumber: entityRegNum,
                address: entityAddress
              })}
              disabled={createEntityMutation.isPending || !entityName || !entityCountry}
            >
              {createEntityMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Entity
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Dialog 2: Assign Employee to Entity ── */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("compliance.entities.assign_employee_title", "Assign Employee to Legal Entity")}</DialogTitle>
            <DialogDescription>
              Assign or re-assign an employee to a legal entity. This will automatically align their base currency.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label>Select Employee</Label>
              <Select value={selectedEmpForAssign} onValueChange={setSelectedEmpForAssign}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose Employee..." />
                </SelectTrigger>
                <SelectContent>
                  {employeesLoading ? (
                    <SelectItem value="loading" disabled>Loading...</SelectItem>
                  ) : (
                    employees.map((emp: any) => (
                      <SelectItem key={emp.id} value={emp.id}>
                        {emp.firstName} {emp.lastName} ({emp.role})
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>{t("compliance.entities.select_entity", "Select Legal Entity")}</Label>
              <Select value={selectedEntityForAssign} onValueChange={setSelectedEntityForAssign}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose Legal Entity..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None (Unassign)</SelectItem>
                  {entities.map((entity: any) => (
                    <SelectItem key={entity.id} value={entity.id}>
                      {entity.name} ({entity.country})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => assignEmployeeMutation.mutate({
                userId: selectedEmpForAssign,
                legalEntityId: selectedEntityForAssign === "none" ? null : selectedEntityForAssign
              })}
              disabled={assignEmployeeMutation.isPending || !selectedEmpForAssign}
            >
              {assignEmployeeMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Assign
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Dialog 3: Track Work Visa ── */}
      <Dialog open={newVisaOpen} onOpenChange={setNewVisaOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("compliance.visas.new_visa", "Track Work Visa")}</DialogTitle>
            <DialogDescription>
              Log work visa details and residency documents for a specific team member.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label>Select Employee</Label>
              <Select value={visaUserId} onValueChange={setVisaUserId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose Employee..." />
                </SelectTrigger>
                <SelectContent>
                  {employees.map((emp: any) => (
                    <SelectItem key={emp.id} value={emp.id}>
                      {emp.firstName} {emp.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>{t("compliance.visas.visa_type", "Visa Type")}</Label>
                <Input
                  placeholder="H-1B, L-1, Tier 2"
                  value={visaType}
                  onChange={(e) => setVisaType(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>{t("compliance.visas.visa_number", "Visa Number")}</Label>
                <Input
                  placeholder="V-12345678"
                  value={visaNumber}
                  onChange={(e) => setVisaNumber(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>{t("compliance.visas.issue_date", "Issue Date")}</Label>
                <Input
                  type="date"
                  value={visaIssueDate}
                  onChange={(e) => setVisaIssueDate(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>{t("compliance.visas.expiry_date", "Expiry Date")}</Label>
                <Input
                  type="date"
                  value={visaExpiryDate}
                  onChange={(e) => setVisaExpiryDate(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>{t("compliance.visas.issuing_country", "Issuing Country")}</Label>
                <Input
                  placeholder="United States"
                  value={visaCountry}
                  onChange={(e) => setVisaCountry(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>{t("compliance.visas.status", "Visa Status")}</Label>
                <Select value={visaStatus} onValueChange={setVisaStatus}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                    <SelectItem value="PENDING">PENDING</SelectItem>
                    <SelectItem value="EXPIRED">EXPIRED</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>{t("compliance.visas.document", "Visa Document URL")}</Label>
              <Input
                type="url"
                placeholder="https://example.com/visa-copy.pdf"
                value={visaDocUrl}
                onChange={(e) => setVisaDocUrl(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewVisaOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => createVisaMutation.mutate({
                userId: visaUserId,
                visaType,
                visaNumber,
                issueDate: new Date(visaIssueDate).toISOString(),
                expiryDate: new Date(visaExpiryDate).toISOString(),
                status: visaStatus,
                issuingCountry: visaCountry,
                documentUrl: visaDocUrl || null
              })}
              disabled={createVisaMutation.isPending || !visaUserId || !visaType || !visaNumber || !visaExpiryDate}
            >
              {createVisaMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Track Visa
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Dialog 4: Edit Work Visa ── */}
      <Dialog open={editVisaOpen} onOpenChange={setEditVisaOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Work Visa</DialogTitle>
            <DialogDescription>
              Update tracked work visa validation details and residency status.
            </DialogDescription>
          </DialogHeader>
          {selectedVisaForEdit && (
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label>{t("compliance.visas.visa_type", "Visa Type")}</Label>
                  <Input
                    value={selectedVisaForEdit.visaType}
                    onChange={(e) => setSelectedVisaForEdit({ ...selectedVisaForEdit, visaType: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>{t("compliance.visas.visa_number", "Visa Number")}</Label>
                  <Input
                    value={selectedVisaForEdit.visaNumber}
                    onChange={(e) => setSelectedVisaForEdit({ ...selectedVisaForEdit, visaNumber: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label>{t("compliance.visas.expiry_date", "Expiry Date")}</Label>
                  <Input
                    type="date"
                    value={new Date(selectedVisaForEdit.expiryDate).toISOString().split("T")[0]}
                    onChange={(e) => setSelectedVisaForEdit({ ...selectedVisaForEdit, expiryDate: new Date(e.target.value).toISOString() })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>{t("compliance.visas.status", "Visa Status")}</Label>
                  <Select
                    value={selectedVisaForEdit.status}
                    onValueChange={(val) => setSelectedVisaForEdit({ ...selectedVisaForEdit, status: val })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                      <SelectItem value="PENDING">PENDING</SelectItem>
                      <SelectItem value="EXPIRED">EXPIRED</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditVisaOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => updateVisaMutation.mutate({
                id: selectedVisaForEdit.id,
                body: {
                  visaType: selectedVisaForEdit.visaType,
                  visaNumber: selectedVisaForEdit.visaNumber,
                  expiryDate: selectedVisaForEdit.expiryDate,
                  status: selectedVisaForEdit.status
                }
              })}
              disabled={updateVisaMutation.isPending}
            >
              {updateVisaMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function CompliancePage() {
  return (
    <ProtectedRoute requiredRole={["ADMIN", "HR", "MANAGER", "EMPLOYEE"]}>
      <ClientOnly>
        <ComplianceDashboardContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
