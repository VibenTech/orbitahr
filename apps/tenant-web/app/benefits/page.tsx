"use client"

import { useState, useEffect, useCallback } from "react"
import { useTranslation } from "react-i18next"
import { apiClient } from "@/lib/api"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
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
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { TableSkeleton, CardGridSkeleton } from "@/components/ui/skeletons"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Progress } from "@/components/ui/progress"
import { Slider } from "@/components/ui/slider"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  Gift,
  Plus,
  Edit,
  Trash2,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRightLeft,
  PiggyBank,
  Percent,
  ShieldAlert,
  RefreshCw,
  FileText,
  PieChart as PieIcon,
  BarChart3,
  Users,
  DollarSign,
  Globe,
  Search,
  Building,
  ArrowRight,
} from "lucide-react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { BenefitPlanSheet } from "@/components/benefits/benefit-plan-sheet"
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  Tooltip as RechartsTooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts"

// ── Types ──────────────────────────────────────────────────────────────────────

interface BenefitPlan {
  id: string
  name: string
  description: string | null
  type: string
  isActive: boolean
  carrier: string | null
  deductible: number | null
  copay: number | null
  coinsurance: number | null
  outOfPocketMax: number | null
  employerContribution: number | null
  employeeCost: number | null
  coverageDetails: any | null
  createdAt: string
  enrollment?: {
    id: string
    status: string
    enrolledAt: string
    coverageLevel?: string
    contributionAmount?: number
    startDate?: string
    endDate?: string
    metadata?: any
  } | null
}

interface Enrollment {
  id: string
  status: string
  enrolledAt: string
  coverageLevel: string | null
  contributionAmount: number | null
  startDate: string | null
  endDate: string | null
  plan: BenefitPlan
  user: { id: string; firstName: string; lastName: string; email: string; department?: { name: string } | null }
}

interface CobraRecord {
  id: string
  userId: string
  status: string
  premium: number
  coverageStart: string | null
  coverageEnd: string | null
  noticeSentAt: string | null
  electedAt: string | null
  createdAt: string
  user: { id: string; firstName: string; lastName: string; email: string }
}

interface AcaReport {
  id: string
  year: number
  status: string
  submittedAt: string | null
  formData: any
  createdAt: string
}

interface CarrierIntegration {
  id: string
  carrierName: string
  planType: string
  apiKey: string | null
  syncInterval: string
  lastSyncAt: string | null
  status: string
  syncLogs: {
    id: string
    status: string
    recordsSynced: number
    errorMessage: string | null
    createdAt: string
  }[]
}

const TYPE_COLORS: Record<string, string> = {
  HEALTH: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-900",
  DENTAL: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-900",
  VISION: "bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950 dark:text-purple-300 dark:border-purple-900",
  PENSION: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-900",
  LIFE_INSURANCE: "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950 dark:text-rose-300 dark:border-rose-900",
  HSA: "bg-cyan-100 text-cyan-800 border-cyan-200 dark:bg-cyan-950 dark:text-cyan-300 dark:border-cyan-900",
  FSA: "bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950 dark:text-indigo-300 dark:border-indigo-900",
  RETIREMENT_401K: "bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950 dark:text-orange-300 dark:border-orange-900",
  COBRA: "bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-800",
  OTHER: "bg-muted text-muted-foreground border-border",
}

const CHART_COLORS = ["#10b981", "#3b82f6", "#8b5cf6", "#f59e0b", "#ec4899", "#06b6d4", "#6366f1", "#f97316"]

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
}

function fmtMoney(amount: number) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(amount)
}

function BenefitsContent() {
  const { t } = useTranslation("benefits")
  const user = useUser()
  const hasPermission = useHasPermission()
  const isHrAdmin = hasPermission("employees:edit")

  // Base Employee state
  const [myPlans, setMyPlans] = useState<BenefitPlan[]>([])
  const [myPlansLoading, setMyPlansLoading] = useState(true)

  // HR admin state
  const [allPlans, setAllPlans] = useState<BenefitPlan[]>([])
  const [allPlansLoading, setAllPlansLoading] = useState(false)
  const [enrollments, setEnrollments] = useState<Enrollment[]>([])
  const [enrollmentsLoading, setEnrollmentsLoading] = useState(false)
  const [openEnrollment, setOpenEnrollment] = useState<any>(null)
  const [cobraRecords, setCobraRecords] = useState<CobraRecord[]>([])
  const [cobraLoading, setCobraLoading] = useState(false)
  const [acaReports, setAcaReports] = useState<AcaReport[]>([])
  const [acaLoading, setAcaLoading] = useState(false)
  const [carriers, setCarriers] = useState<CarrierIntegration[]>([])
  const [carriersLoading, setCarriersLoading] = useState(false)
  const [analyticsData, setAnalyticsData] = useState<any>(null)
  const [analyticsLoading, setAnalyticsLoading] = useState(false)

  // Modals & Sheets
  const [planSheetOpen, setPlanSheetOpen] = useState(false)
  const [editingPlan, setEditingPlan] = useState<BenefitPlan | null>(null)
  const [deletePlan, setDeletePlan] = useState<BenefitPlan | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Employee Wizards state
  const [enrollPlan, setEnrollPlan] = useState<BenefitPlan | null>(null)
  const [selectedCoverage, setSelectedCoverage] = useState<string>("INDIVIDUAL")
  const [contributionInput, setContributionInput] = useState<string>("")
  const [comparePlans, setComparePlans] = useState<string[]>([])

  // Calculator states
  const [hsaCoverage, setHsaCoverage] = useState<string>("INDIVIDUAL")
  const [hsaContribution, setHsaContribution] = useState<number>(3000)
  const [retirementPercent, setRetirementPercent] = useState<number>(6)

  // Sync state
  const [syncingCarrierId, setSyncingCarrierId] = useState<string | null>(null)

  // Open Enrollment Settings
  const [oeName, setOeName] = useState("")
  const [oeStart, setOeStart] = useState("")
  const [oeEnd, setOeEnd] = useState("")
  const [oeActive, setOeActive] = useState(true)

  // Carrier Integration Form
  const [newCarrierName, setNewCarrierName] = useState("")
  const [newCarrierType, setNewCarrierType] = useState("HEALTH")
  const [newCarrierInterval, setNewCarrierInterval] = useState("DAILY")
  const [addCarrierOpen, setAddCarrierOpen] = useState(false)

  // ACA Form
  const [acaYear, setAcaYear] = useState<number>(2026)
  const [viewingAca, setViewingAca] = useState<AcaReport | null>(null)

  // Search/Filters
  const [searchEnrollment, setSearchEnrollment] = useState("")

  const loadMyPlans = useCallback(async () => {
    setMyPlansLoading(true)
    try {
      const r = await apiClient.listBenefitPlansWithEnrollment()
      if (r.success) setMyPlans(Array.isArray(r.data) ? r.data as BenefitPlan[] : [])
    } catch { /* ignore */ }
    finally { setMyPlansLoading(false) }
  }, [])

  const loadAllPlans = useCallback(async () => {
    setAllPlansLoading(true)
    try {
      const r = await apiClient.listBenefitPlans()
      if (r.success) setAllPlans(Array.isArray(r.data) ? r.data as BenefitPlan[] : [])
    } catch { /* ignore */ }
    finally { setAllPlansLoading(false) }
  }, [])

  const loadEnrollments = useCallback(async () => {
    setEnrollmentsLoading(true)
    try {
      const r = await apiClient.listBenefitEnrollments()
      if (r.success) setEnrollments(Array.isArray(r.data) ? r.data as Enrollment[] : [])
    } catch { /* ignore */ }
    finally { setEnrollmentsLoading(false) }
  }, [])

  const loadOpenEnrollment = useCallback(async () => {
    try {
      const r = await apiClient.getActiveOpenEnrollment()
      if (r.success) setOpenEnrollment(r.data)
    } catch { /* ignore */ }
  }, [])

  const loadCobraRecords = useCallback(async () => {
    setCobraLoading(true)
    try {
      const r = await apiClient.listCobraRecords()
      if (r.success) setCobraRecords(Array.isArray(r.data) ? r.data as CobraRecord[] : [])
    } catch { /* ignore */ }
    finally { setCobraLoading(false) }
  }, [])

  const loadAcaReports = useCallback(async () => {
    setAcaLoading(true)
    try {
      const r = await apiClient.listAcaReports()
      if (r.success) setAcaReports(Array.isArray(r.data) ? r.data as AcaReport[] : [])
    } catch { /* ignore */ }
    finally { setAcaLoading(false) }
  }, [])

  const loadCarriers = useCallback(async () => {
    setCarriersLoading(true)
    try {
      const r = await apiClient.listCarrierIntegrations()
      if (r.success) setCarriers(Array.isArray(r.data) ? r.data as CarrierIntegration[] : [])
    } catch { /* ignore */ }
    finally { setCarriersLoading(false) }
  }, [])

  const loadAnalytics = useCallback(async () => {
    setAnalyticsLoading(true)
    try {
      const r = await apiClient.getCostAnalytics()
      if (r.success) setAnalyticsData(r.data)
    } catch { /* ignore */ }
    finally { setAnalyticsLoading(false) }
  }, [])

  useEffect(() => { void loadMyPlans(); void loadOpenEnrollment() }, [loadMyPlans, loadOpenEnrollment])

  useEffect(() => {
    if (isHrAdmin) {
      void loadAllPlans()
      void loadEnrollments()
      void loadCobraRecords()
      void loadAcaReports()
      void loadCarriers()
      void loadAnalytics()
    }
  }, [isHrAdmin, loadAllPlans, loadEnrollments, loadCobraRecords, loadAcaReports, loadCarriers, loadAnalytics])

  // Handles active open enrollment alert to the user
  const showOeAlert = openEnrollment && new Date(openEnrollment.startDate) <= new Date() && new Date(openEnrollment.endDate) >= new Date()

  async function handleEnrollSubmit() {
    if (!enrollPlan) return
    try {
      let finalContribution = contributionInput ? Number(contributionInput) : undefined
      if (enrollPlan.type === "RETIREMENT_401K") {
        // contribution percentage is entered
        finalContribution = contributionInput ? Number(contributionInput) : undefined
      }

      const r = await apiClient.enrollBenefit({
        planId: enrollPlan.id,
        status: "ACTIVE",
        coverageLevel: selectedCoverage,
        contributionAmount: finalContribution,
        startDate: new Date().toISOString(),
      })
      if (r.success) {
        toast.success(`Successfully enrolled in ${enrollPlan.name}`)
        setEnrollPlan(null)
        setContributionInput("")
        await loadMyPlans()
        if (isHrAdmin) await loadAnalytics()
      } else {
        toast.error(r.message || "Failed to enroll")
      }
    } catch {
      toast.error("An error occurred during enrollment")
    }
  }

  async function handleWaive(planId: string) {
    try {
      const r = await apiClient.enrollBenefit({ planId, status: "WAIVED" })
      if (r.success) {
        toast.success("Waived plan successfully")
        await loadMyPlans()
        if (isHrAdmin) await loadAnalytics()
      } else {
        toast.error(r.message || "Failed to waive plan")
      }
    } catch {
      toast.error("Failed to waive plan")
    }
  }

  async function handleCreateOpenEnrollment() {
    try {
      const r = await apiClient.createOpenEnrollment({
        name: oeName,
        startDate: new Date(oeStart).toISOString(),
        endDate: new Date(oeEnd).toISOString(),
        isActive: oeActive,
      })
      if (r.success) {
        toast.success("Open Enrollment period scheduled")
        setOeName("")
        setOeStart("")
        setOeEnd("")
        await loadOpenEnrollment()
      } else {
        toast.error(r.message || "Failed to schedule Open Enrollment")
      }
    } catch {
      toast.error("Failed to schedule Open Enrollment")
    }
  }

  async function handleCreateCarrier() {
    try {
      const r = await apiClient.createCarrierIntegration({
        carrierName: newCarrierName,
        planType: newCarrierType,
        syncInterval: newCarrierInterval,
      })
      if (r.success) {
        toast.success("Carrier Integration registered")
        setNewCarrierName("")
        setAddCarrierOpen(false)
        await loadCarriers()
      } else {
        toast.error(r.message || "Failed to add integration")
      }
    } catch {
      toast.error("Failed to add integration")
    }
  }

  async function handleSyncCarrier(id: string) {
    setSyncingCarrierId(id)
    try {
      const r = await apiClient.syncCarrier(id)
      if (r.success) {
        toast.success("Carrier Sync completed successfully")
        await loadCarriers()
      } else {
        toast.error(r.message || "Sync failed")
      }
    } catch {
      toast.error("Sync failed")
    } finally {
      setSyncingCarrierId(null)
    }
  }

  async function handleGenerateAca() {
    try {
      const r = await apiClient.generateAcaReport(acaYear)
      if (r.success) {
        toast.success(`Generated ACA transmittal reports for tax year ${acaYear}`)
        await loadAcaReports()
      } else {
        toast.error(r.message || "Failed to generate report")
      }
    } catch {
      toast.error("Failed to generate report")
    }
  }

  async function handleUpdateCobra(id: string, status: string) {
    try {
      const r = await apiClient.updateCobraRecord(id, { status })
      if (r.success) {
        toast.success(`COBRA record updated to ${status}`)
        await loadCobraRecords()
      } else {
        toast.error(r.message || "Failed to update record")
      }
    } catch {
      toast.error("Failed to update record")
    }
  }

  const handlePlanSubmit = async (body: any): Promise<boolean> => {
    try {
      const r = editingPlan
        ? await apiClient.updateBenefitPlan(editingPlan.id, body)
        : await apiClient.createBenefitPlan(body)
      if (r.success) {
        toast.success(editingPlan ? t("toast.plan_updated") : t("toast.plan_created"))
        await loadAllPlans()
        await loadMyPlans()
        await loadAnalytics()
        return true
      }
      toast.error(r.message || t("toast.failed_save"))
      return false
    } catch {
      toast.error(t("toast.failed_save"))
      return false
    }
  }

  async function handleDeletePlan() {
    if (!deletePlan) return
    setDeleting(true)
    try {
      const r = await apiClient.deleteBenefitPlan(deletePlan.id)
      if (r.success) {
        toast.success(t("toast.plan_deleted"))
        setDeletePlan(null)
        await loadAllPlans()
        await loadAnalytics()
      } else {
        toast.error(r.message || t("toast.failed_delete"))
      }
    } catch {
      toast.error(t("toast.failed_delete"))
    } finally {
      setDeleting(false)
    }
  }

  // Filter enrollments based on search query
  const filteredEnrollments = enrollments.filter((enr) => {
    const q = searchEnrollment.toLowerCase()
    return (
      enr.user.firstName.toLowerCase().includes(q) ||
      enr.user.lastName.toLowerCase().includes(q) ||
      enr.user.email.toLowerCase().includes(q) ||
      enr.plan.name.toLowerCase().includes(q)
    )
  })

  // Format Recharts data safely
  const pieData = analyticsData?.costByType
    ? Object.keys(analyticsData.costByType).map((key) => ({
        name: key,
        value: analyticsData.costByType[key],
      }))
    : []

  const barData = analyticsData?.costByDepartment
    ? Object.keys(analyticsData.costByDepartment).map((key) => ({
        name: key,
        amount: analyticsData.costByDepartment[key],
      }))
    : []

  // Employee projections
  const basicSalary = user?.basicSalary ? Number(user.basicSalary) : 80000
  const monthlySalary = basicSalary / 12
  const selected401kContribution = monthlySalary * (retirementPercent / 100)
  // Match 100% up to 4%
  const employer401kMatch = monthlySalary * (Math.min(retirementPercent, 4) / 100)
  const total401kSavingsMonthly = selected401kContribution + employer401kMatch

  return (
    <div className="space-y-6">
      {/* Open Enrollment Alert Banner */}
      {showOeAlert && (
        <Alert className="bg-primary/10 border-primary/20 text-primary-foreground py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Gift className="h-6 w-6 text-primary animate-pulse" />
            <div>
              <AlertTitle className="text-primary font-bold text-base">Annual Open Enrollment is Active!</AlertTitle>
              <AlertDescription className="text-muted-foreground text-sm">
                Select, compare, or waive your company benefits. Active window closes on <strong>{fmtDate(openEnrollment.endDate)}</strong>.
              </AlertDescription>
            </div>
          </div>
          <Badge className="bg-primary text-primary-foreground uppercase text-xs font-semibold px-2.5 py-1">Action Required</Badge>
        </Alert>
      )}

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Gift className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            {isHrAdmin ? t("subtitle_admin") : t("subtitle_employee")}
          </p>
        </div>
        {isHrAdmin && (
          <Button onClick={() => { setEditingPlan(null); setPlanSheetOpen(true) }}>
            <Plus className="h-4 w-4 mr-2" />
            Create Plan
          </Button>
        )}
      </div>

      {isHrAdmin ? (
        // ── Admin Dashboard ─────────────────────────────────────────────────────────────
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="bg-muted p-1 rounded-xl">
            <TabsTrigger value="overview">{t("tabs.analytics")}</TabsTrigger>
            <TabsTrigger value="plans">{t("tabs.all_plans")} ({allPlans.length})</TabsTrigger>
            <TabsTrigger value="enrollments">{t("tabs.enrollments")} ({enrollments.length})</TabsTrigger>
            <TabsTrigger value="open-enrollment">{t("tabs.open_enrollment")}</TabsTrigger>
            <TabsTrigger value="cobra">{t("tabs.cobra")}</TabsTrigger>
            <TabsTrigger value="aca">{t("tabs.aca")}</TabsTrigger>
            <TabsTrigger value="carriers">{t("tabs.carriers")}</TabsTrigger>
          </TabsList>

          {/* Overview / Analytics Dashboard */}
          <TabsContent value="overview" className="space-y-6">
            {analyticsLoading ? (
              <CardGridSkeleton count={4} />
            ) : analyticsData ? (
              <div className="space-y-6">
                {/* Scorecards */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Total Enrolled</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold flex items-center gap-2">
                        <Users className="h-5 w-5 text-primary" />
                        {analyticsData.summary.totalEnrolled}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">Active benefit enrollments</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Employee Cost (Mo)</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                        {fmtMoney(analyticsData.summary.totalEmployeeCost)}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">Direct employee salary deductions</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Employer Cost (Mo)</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                        {fmtMoney(analyticsData.summary.totalEmployerCost)}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">Company funded share</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Total Combined (Mo)</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">
                        {fmtMoney(analyticsData.summary.totalCombinedCost)}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">Total benefit spend</p>
                    </CardContent>
                  </Card>
                </div>

                {/* Charts */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Spend by Type */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm font-bold flex items-center gap-2">
                        <PieIcon className="h-4 w-4 text-primary" />
                        Benefit Cost Distribution by Type
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="h-[300px]">
                      {pieData.length === 0 ? (
                        <div className="flex items-center justify-center h-full text-sm text-muted-foreground">No cost data available.</div>
                      ) : (
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={pieData}
                              cx="50%"
                              cy="50%"
                              labelLine={false}
                              label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                              outerRadius={80}
                              fill="#8884d8"
                              dataKey="value"
                            >
                              {pieData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                              ))}
                            </Pie>
                            <RechartsTooltip formatter={(val: any) => fmtMoney(Number(val))} />
                          </PieChart>
                        </ResponsiveContainer>
                      )}
                    </CardContent>
                  </Card>

                  {/* Spend by Department */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm font-bold flex items-center gap-2">
                        <BarChart3 className="h-4 w-4 text-primary" />
                        Total Spend by Department
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="h-[300px]">
                      {barData.length === 0 ? (
                        <div className="flex items-center justify-center h-full text-sm text-muted-foreground">No cost data available.</div>
                      ) : (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={barData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} />
                            <XAxis dataKey="name" />
                            <YAxis tickFormatter={(val) => `$${val}`} />
                            <RechartsTooltip formatter={(val: any) => fmtMoney(Number(val))} />
                            <Bar dataKey="amount" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-sm text-muted-foreground">Failed to load analytics data.</div>
            )}
          </TabsContent>

          {/* Benefit Plans */}
          <TabsContent value="plans">
            {allPlansLoading ? (
              <TableSkeleton rows={5} cols={5} />
            ) : allPlans.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 border border-dashed rounded-xl bg-card gap-3 text-center">
                <Gift className="h-10 w-10 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">No benefit plans configured.</p>
                <Button size="sm" onClick={() => setPlanSheetOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Plan
                </Button>
              </div>
            ) : (
              <div className="rounded-xl border bg-card overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Carrier</TableHead>
                      <TableHead>Monthly Costs (Employee/Employer)</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="w-24" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {allPlans.map((plan) => (
                      <TableRow key={plan.id}>
                        <TableCell>
                          <p className="font-semibold text-sm">{plan.name}</p>
                          {plan.description && <p className="text-xs text-muted-foreground line-clamp-1">{plan.description}</p>}
                        </TableCell>
                        <TableCell>
                          <Badge className={`border text-xs ${TYPE_COLORS[plan.type] ?? TYPE_COLORS.OTHER}`}>
                            {plan.type}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm font-medium">{plan.carrier || "—"}</TableCell>
                        <TableCell className="text-sm">
                          {plan.employeeCost != null || plan.employerContribution != null ? (
                            <span className="font-mono text-xs">
                              {fmtMoney(Number(plan.employeeCost || 0))} / {fmtMoney(Number(plan.employerContribution || 0))}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={plan.isActive ? "default" : "secondary"}>
                            {plan.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => { setEditingPlan(plan); setPlanSheetOpen(true) }}>
                              <Edit className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => setDeletePlan(plan)}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>

          {/* Enrollments */}
          <TabsContent value="enrollments" className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by employee name, plan, or type..."
                  value={searchEnrollment}
                  onChange={(e) => setSearchEnrollment(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            {enrollmentsLoading ? (
              <TableSkeleton rows={6} cols={5} />
            ) : filteredEnrollments.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 border border-dashed rounded-xl bg-card text-center">
                <p className="text-sm text-muted-foreground">No enrollments found matching search.</p>
              </div>
            ) : (
              <div className="rounded-xl border bg-card overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Plan</TableHead>
                      <TableHead>Coverage Level</TableHead>
                      <TableHead>Contribution</TableHead>
                      <TableHead>Enrolled At</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredEnrollments.map((enr) => (
                      <TableRow key={enr.id}>
                        <TableCell>
                          <p className="font-semibold text-sm">{enr.user.firstName} {enr.user.lastName}</p>
                          <p className="text-xs text-muted-foreground">{enr.user.email}</p>
                          {enr.user.department && <Badge variant="outline" className="mt-1 text-[10px]">{enr.user.department.name}</Badge>}
                        </TableCell>
                        <TableCell>
                          <p className="text-sm font-medium">{enr.plan.name}</p>
                          <Badge className={`border text-[10px] mt-1 ${TYPE_COLORS[enr.plan.type] ?? TYPE_COLORS.OTHER}`}>
                            {enr.plan.type}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm font-medium">{enr.coverageLevel || "Individual"}</TableCell>
                        <TableCell className="text-sm font-mono font-medium">
                          {enr.contributionAmount != null
                            ? enr.plan.type === "RETIREMENT_401K"
                              ? `${enr.contributionAmount}%`
                              : fmtMoney(enr.contributionAmount)
                            : "—"}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{fmtDate(enr.enrolledAt)}</TableCell>
                        <TableCell>
                          <Badge variant={enr.status === "ACTIVE" ? "default" : "secondary"}>
                            {enr.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>

          {/* Open Enrollment setup */}
          <TabsContent value="open-enrollment" className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="col-span-1">
              <CardHeader>
                <CardTitle className="text-base font-bold">Schedule Enrollment Period</CardTitle>
                <CardDescription>Setup the yearly selection window for employees.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Period Label</Label>
                  <Input placeholder="e.g. 2026 Open Enrollment" value={oeName} onChange={(e) => setOeName(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Start Date</Label>
                  <Input type="date" value={oeStart} onChange={(e) => setOeStart(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>End Date</Label>
                  <Input type="date" value={oeEnd} onChange={(e) => setOeEnd(e.target.value)} />
                </div>
                <div className="flex items-center justify-between border-t pt-4 mt-2">
                  <Label>Activate Immediately</Label>
                  <Switch checked={oeActive} onCheckedChange={setOeActive} />
                </div>
                <Button className="w-full mt-4" onClick={handleCreateOpenEnrollment} disabled={!oeName || !oeStart || !oeEnd}>
                  Schedule Period
                </Button>
              </CardContent>
            </Card>

            <Card className="col-span-2">
              <CardHeader>
                <CardTitle className="text-base font-bold">Scheduled Enrollment Calendars</CardTitle>
                <CardDescription>View all historical and active enrollment windows.</CardDescription>
              </CardHeader>
              <CardContent>
                {openEnrollment ? (
                  <div className="border border-border rounded-xl p-4 bg-muted/20 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-sm text-primary">{openEnrollment.name}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Timeline: <strong>{fmtDate(openEnrollment.startDate)}</strong> to <strong>{fmtDate(openEnrollment.endDate)}</strong>
                      </p>
                    </div>
                    <Badge variant={openEnrollment.isActive ? "default" : "secondary"}>
                      {openEnrollment.isActive ? "Active / Active" : "Scheduled / Closed"}
                    </Badge>
                  </div>
                ) : (
                  <div className="text-center py-12 text-sm text-muted-foreground border border-dashed rounded-xl">
                    No open enrollment periods scheduled yet.
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* COBRA Logs */}
          <TabsContent value="cobra" className="space-y-4">
            {cobraLoading ? (
              <TableSkeleton rows={4} cols={5} />
            ) : cobraRecords.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 border border-dashed rounded-xl bg-card text-center">
                <ShieldAlert className="h-10 w-10 text-muted-foreground/30 mb-2" />
                <p className="text-sm text-muted-foreground">No active COBRA records on file.</p>
                <p className="text-xs text-muted-foreground mt-0.5">Records are generated automatically when offboardings are completed.</p>
              </div>
            ) : (
              <div className="rounded-xl border bg-card overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Monthly Premium</TableHead>
                      <TableHead>Election status</TableHead>
                      <TableHead>Coverage timeline</TableHead>
                      <TableHead>Election Date / Notice Date</TableHead>
                      <TableHead className="w-32" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {cobraRecords.map((rec) => (
                      <TableRow key={rec.id}>
                        <TableCell>
                          <p className="font-semibold text-sm">{rec.user.firstName} {rec.user.lastName}</p>
                          <p className="text-xs text-muted-foreground">{rec.user.email}</p>
                        </TableCell>
                        <TableCell className="text-sm font-mono font-medium">{fmtMoney(rec.premium)}</TableCell>
                        <TableCell>
                          <Badge variant={rec.status === "ELECTED" ? "default" : rec.status === "PENDING" ? "secondary" : "outline"}>
                            {rec.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm">
                          {rec.coverageStart && rec.coverageEnd ? (
                            <span>{fmtDate(rec.coverageStart)} - {fmtDate(rec.coverageEnd)}</span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-sm">
                          <p className="text-xs">Notice: {rec.noticeSentAt ? fmtDate(rec.noticeSentAt) : "Not sent"}</p>
                          {rec.electedAt && <p className="text-xs text-muted-foreground">Elected: {fmtDate(rec.electedAt)}</p>}
                        </TableCell>
                        <TableCell>
                          <Select value={rec.status} onValueChange={(v) => handleUpdateCobra(rec.id, v)}>
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue placeholder="Update Status" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="PENDING">Pending Notice</SelectItem>
                              <SelectItem value="ELECTED">Elected</SelectItem>
                              <SelectItem value="WAIVED">Waived</SelectItem>
                              <SelectItem value="EXPIRED">Expired</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>

          {/* ACA Compliance Filing */}
          <TabsContent value="aca" className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="col-span-1">
              <CardHeader>
                <CardTitle className="text-base font-bold">ACA Filing (1094-C/1095-C)</CardTitle>
                <CardDescription>Generate authoritative transmittal tax forms for employer health offerings.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Tax Year</Label>
                  <Select value={String(acaYear)} onValueChange={(v) => setAcaYear(Number(v))}>
                    <SelectTrigger>
                      <SelectValue placeholder="Year" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="2026">2026</SelectItem>
                      <SelectItem value="2025">2025</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button className="w-full" onClick={handleGenerateAca}>
                  Generate Report
                </Button>
              </CardContent>
            </Card>

            <Card className="col-span-2">
              <CardHeader>
                <CardTitle className="text-base font-bold">Generated Compliance Transmittals</CardTitle>
                <CardDescription>Review transmittal reports and download XML/JSON formats for IRS e-file upload.</CardDescription>
              </CardHeader>
              <CardContent>
                {acaLoading ? (
                  <div className="py-8 text-center text-sm text-muted-foreground">Loading compliance reports...</div>
                ) : acaReports.length === 0 ? (
                  <div className="text-center py-12 text-sm text-muted-foreground border border-dashed rounded-xl">
                    No compliance reports generated yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {acaReports.map((rep) => (
                      <div key={rep.id} className="border border-border rounded-xl p-4 bg-muted/20 flex items-center justify-between">
                        <div>
                          <p className="font-bold text-sm">Tax Year {rep.year} transmittal report</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Status: <strong className="uppercase">{rep.status}</strong> • Employees Attached:{" "}
                            <strong>{rep.formData?.form1094C_authoritativeTransmittal?.totalForm1095CAttached || 0}</strong>
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => setViewingAca(rep)}>
                            <FileText className="h-3.5 w-3.5 mr-1.5" />
                            View Form Details
                          </Button>
                          <Button size="sm" variant="ghost" className="h-8 text-xs border" onClick={() => {
                            const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(rep.formData, null, 2))
                            const downloadAnchor = document.createElement('a')
                            downloadAnchor.setAttribute("href", dataStr)
                            downloadAnchor.setAttribute("download", `orbitahr_aca_1094_1095_${rep.year}.json`)
                            document.body.appendChild(downloadAnchor)
                            downloadAnchor.click()
                            downloadAnchor.remove()
                            toast.success("Filing statement exported successfully")
                          }}>
                            Export JSON
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Carrier integrations */}
          <TabsContent value="carriers" className="space-y-4">
            <div className="flex justify-between items-center">
              <p className="text-sm text-muted-foreground">Synchronize enrollment and benefits selection data directly with active insurance providers.</p>
              <Button onClick={() => setAddCarrierOpen(true)}>
                <Building className="h-4 w-4 mr-2" />
                Register Carrier Pipeline
              </Button>
            </div>

            {carriersLoading ? (
              <TableSkeleton rows={3} cols={4} />
            ) : carriers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 border border-dashed rounded-xl bg-card text-center">
                <Globe className="h-10 w-10 text-muted-foreground/30 mb-2" />
                <p className="text-sm text-muted-foreground">No carrier sync pipelines registered.</p>
                <Button size="sm" className="mt-3" onClick={() => setAddCarrierOpen(true)}>
                  Register Carrier Pipeline
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {carriers.map((car) => {
                  const syncing = syncingCarrierId === car.id
                  return (
                    <Card key={car.id}>
                      <CardHeader className="pb-3 border-b flex flex-row items-center justify-between">
                        <div>
                          <CardTitle className="text-sm font-bold flex items-center gap-2">
                            <Building className="h-4 w-4 text-primary" />
                            {car.carrierName}
                          </CardTitle>
                          <CardDescription className="text-xs mt-1">Plan Sync Type: <strong>{car.planType}</strong> • Interval: <strong>{car.syncInterval}</strong></CardDescription>
                        </div>
                        <Button size="sm" onClick={() => handleSyncCarrier(car.id)} disabled={syncing}>
                          <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${syncing ? "animate-spin" : ""}`} />
                          {syncing ? "Syncing..." : "Sync Now"}
                        </Button>
                      </CardHeader>
                      <CardContent className="pt-4 space-y-3">
                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">API Connection Status:</span>
                          <Badge variant="default" className="bg-emerald-600">CONNECTED</Badge>
                        </div>
                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">Last Sync Executed:</span>
                          <span className="font-medium">{car.lastSyncAt ? fmtDate(car.lastSyncAt) : "Never executed"}</span>
                        </div>
                        <div className="pt-2 border-t">
                          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Sync Execution History</p>
                          {car.syncLogs && car.syncLogs.length > 0 ? (
                            <div className="space-y-1.5 font-mono text-[10px]">
                              {car.syncLogs.map((log) => (
                                <div key={log.id} className="flex justify-between items-center text-muted-foreground">
                                  <span>{fmtDate(log.createdAt)}</span>
                                  <span>Records synced: {log.recordsSynced}</span>
                                  <Badge className="text-[9px] h-4 py-0" variant={log.status === "SUCCESS" ? "default" : "destructive"}>
                                    {log.status}
                                  </Badge>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-[10px] text-muted-foreground">No sync history logs available.</p>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      ) : (
        // ── Employee View ─────────────────────────────────────────────────────────────
        <Tabs defaultValue="enrollment" className="space-y-6">
          <TabsList className="bg-muted p-1 rounded-xl">
            <TabsTrigger value="enrollment">Enroll in Benefits</TabsTrigger>
            <TabsTrigger value="calculator">HSA & FSA limits Calculator</TabsTrigger>
            <TabsTrigger value="projection">401(k) projection</TabsTrigger>
          </TabsList>

          {/* Self-Service Enrollment Wizard */}
          <TabsContent value="enrollment" className="space-y-6">
            {myPlansLoading ? (
              <CardGridSkeleton count={3} />
            ) : myPlans.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 border border-dashed rounded-xl bg-card text-center">
                <Gift className="h-10 w-10 text-muted-foreground/30 mb-3" />
                <p className="text-sm font-semibold text-muted-foreground">{t("no_plans")}</p>
                <p className="text-xs text-muted-foreground mt-1">{t("no_plans_desc")}</p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex justify-between items-center bg-muted/30 p-4 rounded-xl border border-border/60">
                  <div>
                    <h2 className="text-sm font-bold">Compare plans side-by-side</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">Select up to 3 medical/dental/vision plans to compare coverage details.</p>
                  </div>
                  {comparePlans.length > 0 && (
                    <Button variant="outline" size="sm" onClick={() => setComparePlans([])} className="h-8 text-xs">
                      Clear Comparison ({comparePlans.length})
                    </Button>
                  )}
                </div>

                {/* Compare plans details */}
                {comparePlans.length > 0 && (
                  <Card className="border border-primary/20 bg-primary/5">
                    <CardHeader className="pb-3 border-b border-primary/10">
                      <CardTitle className="text-sm font-bold flex items-center gap-2">
                        <ArrowRightLeft className="h-4 w-4 text-primary" />
                        Plan Comparison Matrix
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-4 overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-[180px]">Feature</TableHead>
                            {comparePlans.map((id) => {
                              const p = myPlans.find((plan) => plan.id === id)
                              return <TableHead key={id} className="font-bold text-primary">{p?.name}</TableHead>
                            })}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          <TableRow>
                            <TableCell className="font-medium">Plan Type</TableCell>
                            {comparePlans.map((id) => {
                              const p = myPlans.find((plan) => plan.id === id)
                              return <TableCell key={id} className="text-sm font-medium">{p?.type}</TableCell>
                            })}
                          </TableRow>
                          <TableRow>
                            <TableCell className="font-medium">Carrier Name</TableCell>
                            {comparePlans.map((id) => {
                              const p = myPlans.find((plan) => plan.id === id)
                              return <TableCell key={id} className="text-sm font-medium">{p?.carrier || "—"}</TableCell>
                            })}
                          </TableRow>
                          <TableRow>
                            <TableCell className="font-medium">Deductible</TableCell>
                            {comparePlans.map((id) => {
                              const p = myPlans.find((plan) => plan.id === id)
                              return <TableCell key={id} className="text-sm font-mono">{p?.deductible != null ? fmtMoney(p.deductible) : "—"}</TableCell>
                            })}
                          </TableRow>
                          <TableRow>
                            <TableCell className="font-medium">Copay</TableCell>
                            {comparePlans.map((id) => {
                              const p = myPlans.find((plan) => plan.id === id)
                              return <TableCell key={id} className="text-sm font-mono">{p?.copay != null ? fmtMoney(p.copay) : "—"}</TableCell>
                            })}
                          </TableRow>
                          <TableRow>
                            <TableCell className="font-medium">Coinsurance</TableCell>
                            {comparePlans.map((id) => {
                              const p = myPlans.find((plan) => plan.id === id)
                              return <TableCell key={id} className="text-sm font-mono">{p?.coinsurance != null ? `${Math.round(p.coinsurance * 100)}%` : "—"}</TableCell>
                            })}
                          </TableRow>
                          <TableRow>
                            <TableCell className="font-medium">Out of Pocket Max</TableCell>
                            {comparePlans.map((id) => {
                              const p = myPlans.find((plan) => plan.id === id)
                              return <TableCell key={id} className="text-sm font-mono">{p?.outOfPocketMax != null ? fmtMoney(p.outOfPocketMax) : "—"}</TableCell>
                            })}
                          </TableRow>
                          <TableRow>
                            <TableCell className="font-medium">Employee Cost (Mo)</TableCell>
                            {comparePlans.map((id) => {
                              const p = myPlans.find((plan) => plan.id === id)
                              return <TableCell key={id} className="text-sm font-mono text-indigo-600 font-semibold">{p?.employeeCost != null ? fmtMoney(p.employeeCost) : "—"}</TableCell>
                            })}
                          </TableRow>
                          <TableRow>
                            <TableCell className="font-medium">Employer Share (Mo)</TableCell>
                            {comparePlans.map((id) => {
                              const p = myPlans.find((plan) => plan.id === id)
                              return <TableCell key={id} className="text-sm font-mono text-emerald-600 font-semibold">{p?.employerContribution != null ? fmtMoney(p.employerContribution) : "—"}</TableCell>
                            })}
                          </TableRow>
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                )}

                {/* Plans lists */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {myPlans.map((plan) => {
                    const isEnrolled = plan.enrollment?.status === "ACTIVE"
                    const enrolledInOtherType = plan.enrollment && plan.enrollment.status !== "ACTIVE"
                    const inComparison = comparePlans.includes(plan.id)

                    return (
                      <Card key={plan.id} className={`flex flex-col justify-between ${isEnrolled ? "border-primary ring-1 ring-primary bg-primary/[0.02]" : ""}`}>
                        <CardHeader className="pb-3">
                          <div className="flex justify-between items-start gap-2">
                            <div>
                              <CardTitle className="text-base font-bold">{plan.name}</CardTitle>
                              {plan.carrier && <p className="text-xs text-muted-foreground mt-0.5">{plan.carrier}</p>}
                            </div>
                            <Badge className={`border text-[10px] ${TYPE_COLORS[plan.type] ?? TYPE_COLORS.OTHER}`}>
                              {plan.type}
                            </Badge>
                          </div>
                          {plan.description && <CardDescription className="text-xs mt-2 line-clamp-2">{plan.description}</CardDescription>}
                        </CardHeader>
                        <CardContent className="space-y-4 pt-0">
                          {/* Cost and Deductible Quick Info */}
                          <div className="grid grid-cols-2 gap-2 bg-muted/40 p-3 rounded-lg text-xs font-mono border border-border/40">
                            <div>
                              <span className="text-muted-foreground block text-[9px] uppercase tracking-wider">Your Cost:</span>
                              <span className="font-bold text-sm text-indigo-600 dark:text-indigo-400">
                                {plan.employeeCost != null ? fmtMoney(plan.employeeCost) : "$0.00"}
                                <span className="text-[10px] text-muted-foreground font-normal">/mo</span>
                              </span>
                            </div>
                            <div>
                              <span className="text-muted-foreground block text-[9px] uppercase tracking-wider">Deductible:</span>
                              <span className="font-bold text-sm">
                                {plan.deductible != null ? fmtMoney(plan.deductible) : "None"}
                              </span>
                            </div>
                          </div>

                          {/* Copay / OOP quick detail */}
                          {(plan.copay != null || plan.outOfPocketMax != null) && (
                            <div className="flex justify-between text-xs text-muted-foreground">
                              {plan.copay != null && <span>Copay: <strong className="font-mono text-foreground">{fmtMoney(plan.copay)}</strong></span>}
                              {plan.outOfPocketMax != null && <span>OOP Max: <strong className="font-mono text-foreground">{fmtMoney(plan.outOfPocketMax)}</strong></span>}
                            </div>
                          )}

                          {plan.coverageDetails?.providerNetworkUrl && (
                            <a
                              href={plan.coverageDetails.providerNetworkUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs text-primary hover:underline flex items-center gap-1 mt-1"
                            >
                              <Globe className="h-3 w-3" />
                              View Provider Directory
                            </a>
                          )}

                          <div className="flex items-center gap-2 pt-2 border-t mt-4">
                            {/* Compare Checkbox */}
                            {(plan.type === "HEALTH" || plan.type === "DENTAL" || plan.type === "VISION") && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="flex-1 h-8 text-xs"
                                onClick={() => {
                                  if (inComparison) {
                                    setComparePlans(comparePlans.filter((id) => id !== plan.id))
                                  } else {
                                    if (comparePlans.length >= 3) {
                                      toast.warning("You can compare up to 3 plans at a time.")
                                      return
                                    }
                                    setComparePlans([...comparePlans, plan.id])
                                  }
                                }}
                              >
                                {inComparison ? "Remove Compare" : "Compare"}
                              </Button>
                            )}

                            {/* Enroll / Waive buttons */}
                            {isEnrolled ? (
                              <Button size="sm" variant="destructive" className="flex-1 h-8 text-xs" onClick={() => handleWaive(plan.id)}>
                                {t("waive")}
                              </Button>
                            ) : (
                              <Button size="sm" className="flex-1 h-8 text-xs" onClick={() => {
                                setSelectedCoverage("INDIVIDUAL")
                                setContributionInput(plan.type === "RETIREMENT_401K" ? "6" : "")
                                setEnrollPlan(plan)
                              }}>
                                {t("enroll")}
                              </Button>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>
              </div>
            )}
          </TabsContent>

          {/* HSA & FSA compliance limits tool */}
          <TabsContent value="calculator" className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="col-span-1">
              <CardHeader>
                <CardTitle className="text-base font-bold">HSA/FSA Limit Tracker (2026)</CardTitle>
                <CardDescription>Track your contribution compliance for Health Savings and Flexible Spending Accounts.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Coverage Tier Selection</Label>
                  <Select value={hsaCoverage} onValueChange={setHsaCoverage}>
                    <SelectTrigger>
                      <SelectValue placeholder="Coverage Tier" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="INDIVIDUAL">Individual Coverage</SelectItem>
                      <SelectItem value="FAMILY">Family / Dependent Coverage</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Planned Annual Contribution ($)</Label>
                  <Input type="number" value={hsaContribution} onChange={(e) => setHsaContribution(Number(e.target.value))} />
                </div>

                {/* 2026 limits gauge */}
                {(() => {
                  const limit = hsaCoverage === "FAMILY" ? 8750 : 4400
                  const isOver = hsaContribution > limit
                  const pct = Math.min((hsaContribution / limit) * 100, 100)

                  return (
                    <div className="space-y-2 pt-2">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-muted-foreground">Compliance Limit:</span>
                        <span className="font-mono text-primary">${limit.toLocaleString()}</span>
                      </div>
                      <Progress value={pct} className={isOver ? "bg-destructive/20 [&>div]:bg-destructive" : ""} />
                      {isOver ? (
                        <div className="bg-destructive/10 border border-destructive/20 text-destructive text-[11px] rounded p-2.5 flex items-start gap-2 mt-2">
                          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                          <span>Warning: Your annual contribution exceeds the IRS 2026 limit of <strong>${limit.toLocaleString()}</strong>. Excess contributions may trigger tax penalties.</span>
                        </div>
                      ) : (
                        <p className="text-[11px] text-muted-foreground">Your contribution is compliant under IRS guidelines for tax year 2026.</p>
                      )}
                    </div>
                  )
                })()}
              </CardContent>
            </Card>

            <Card className="col-span-2">
              <CardHeader>
                <CardTitle className="text-base font-bold">Health Savings Accounts (HSA) Overview</CardTitle>
                <CardDescription>HSAs offer triple-tax-advantages: tax-deductible contributions, tax-free growth, and tax-free withdrawals for medical costs.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 border rounded-xl bg-muted/10">
                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">HSA 2026 Individual Limit</p>
                    <p className="text-lg font-mono font-bold mt-1 text-primary">$4,400</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">Allowed for employee-only health plans.</p>
                  </div>
                  <div className="p-3 border rounded-xl bg-muted/10">
                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">HSA 2026 Family Limit</p>
                    <p className="text-lg font-mono font-bold mt-1 text-primary">$8,750</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">Allowed for employee + dependents health plans.</p>
                  </div>
                </div>
                <div className="p-3 border border-border/80 rounded-xl bg-muted/20 space-y-2 text-xs">
                  <p className="font-bold flex items-center gap-1.5"><PiggyBank className="h-4 w-4 text-primary" /> HSA Employer Match Programs</p>
                  <p className="text-muted-foreground">OrbitaHR matches up to $500 per year in HSA deposits for active employees enrolled in High Deductible Health Plans (HDHP).</p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 401(k) Projection Tool */}
          <TabsContent value="projection" className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="col-span-1">
              <CardHeader>
                <CardTitle className="text-base font-bold">401(k) Contribution Rates</CardTitle>
                <CardDescription>Adjust your contribution percentage to project match and vesting timeline.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-3">
                  <div className="flex justify-between text-sm font-semibold">
                    <Label>Contribution Percentage</Label>
                    <span className="text-primary font-mono">{retirementPercent}%</span>
                  </div>
                  <Slider
                    min={0}
                    max={15}
                    step={1}
                    value={[retirementPercent]}
                    onValueChange={(val) => setRetirementPercent(val[0])}
                  />
                  <p className="text-[10px] text-muted-foreground">Annual base salary: <strong className="font-mono">{fmtMoney(basicSalary)}</strong> (${(monthlySalary).toLocaleString('en-US', {maximumFractionDigits: 0})}/mo)</p>
                </div>

                <div className="border-t pt-4 space-y-2.5 text-xs font-medium">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Your Monthly Contribution:</span>
                    <span className="font-mono text-indigo-600 font-semibold">{fmtMoney(selected401kContribution)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Employer Matching Contribution:</span>
                    <span className="font-mono text-emerald-600 font-semibold">{fmtMoney(employer401kMatch)}</span>
                  </div>
                  <div className="flex justify-between border-t pt-2 font-bold text-sm">
                    <span>Total Saved per Month:</span>
                    <span className="font-mono">{fmtMoney(total401kSavingsMonthly)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="col-span-2">
              <CardHeader>
                <CardTitle className="text-base font-bold">Vesting Timeline & Projections</CardTitle>
                <CardDescription>Employer matching contributions match 100% of employee contribution up to 4% of base salary.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="p-4 bg-muted/20 border border-border/80 rounded-xl flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Percent className="h-6 w-6 text-primary" />
                    <div>
                      <p className="font-bold text-sm text-primary">Matching rules: 100% match up to 4%</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Vesting schedule: <strong>Immediate (100% vested from day one)</strong></p>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-xs bg-emerald-100 text-emerald-800 border-emerald-200">100% Vested</Badge>
                </div>

                {/* Annual projection score */}
                <div className="grid grid-cols-3 gap-4 text-center font-mono">
                  <div className="p-3 border rounded-xl bg-card">
                    <span className="text-[10px] text-muted-foreground block uppercase">Annual Employee Contribution</span>
                    <span className="font-bold text-base mt-1 block text-indigo-600">{fmtMoney(selected401kContribution * 12)}</span>
                  </div>
                  <div className="p-3 border rounded-xl bg-card">
                    <span className="text-[10px] text-muted-foreground block uppercase">Annual Employer Match</span>
                    <span className="font-bold text-base mt-1 block text-emerald-600">{fmtMoney(employer401kMatch * 12)}</span>
                  </div>
                  <div className="p-3 border rounded-xl bg-card">
                    <span className="text-[10px] text-muted-foreground block uppercase">Annual Total Savings</span>
                    <span className="font-bold text-base mt-1 block">{fmtMoney(total401kSavingsMonthly * 12)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}

      {/* Enroll plan modal dialog */}
      <Dialog open={!!enrollPlan} onOpenChange={(v) => { if (!v) setEnrollPlan(null) }}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Enroll in {enrollPlan?.name}</DialogTitle>
            <DialogDescription>
              Submit your benefits selection details to HR administration for enrollment.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {enrollPlan && (enrollPlan.type === "HEALTH" || enrollPlan.type === "DENTAL" || enrollPlan.type === "VISION") && (
              <div className="space-y-2">
                <Label>Coverage Tier</Label>
                <Select value={selectedCoverage} onValueChange={setSelectedCoverage}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select Coverage Level" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="INDIVIDUAL">Individual Coverage</SelectItem>
                    <SelectItem value="FAMILY">Family Coverage</SelectItem>
                    <SelectItem value="SPOUSE">Individual + Spouse</SelectItem>
                    <SelectItem value="CHILDREN">Individual + Children</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {enrollPlan && (enrollPlan.type === "HSA" || enrollPlan.type === "FSA") && (
              <div className="space-y-2">
                <Label>Coverage Tier</Label>
                <Select value={selectedCoverage} onValueChange={setSelectedCoverage}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select Coverage Level" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="INDIVIDUAL">Individual Coverage</SelectItem>
                    <SelectItem value="FAMILY">Family Coverage</SelectItem>
                  </SelectContent>
                </Select>
                <div className="space-y-2 pt-2">
                  <Label>Annual Contribution Amount ($)</Label>
                  <Input
                    type="number"
                    value={contributionInput}
                    onChange={(e) => setContributionInput(e.target.value)}
                    placeholder="e.g. 3000"
                  />
                  <p className="text-[10px] text-muted-foreground">
                    2026 Limits: HSA / FSA max is <strong>{selectedCoverage === "FAMILY" ? "$8,750" : "$4,400"}</strong>.
                  </p>
                </div>
              </div>
            )}

            {enrollPlan && enrollPlan.type === "RETIREMENT_401K" && (
              <div className="space-y-2">
                <Label>Contribution Percentage (%)</Label>
                <Input
                  type="number"
                  min="0"
                  max="15"
                  value={contributionInput}
                  onChange={(e) => setContributionInput(e.target.value)}
                  placeholder="e.g. 6"
                />
                <p className="text-[10px] text-muted-foreground">Employer matches 100% up to 4% of salary.</p>
              </div>
            )}

            {/* Premium details projection preview */}
            {enrollPlan && (
              <div className="bg-muted/30 border border-border/80 rounded-lg p-3 text-xs flex justify-between font-mono mt-2">
                <span className="text-muted-foreground">Estimated Cost:</span>
                <span className="font-bold text-indigo-600 dark:text-indigo-400">
                  {enrollPlan.employeeCost != null
                    ? fmtMoney(Number(enrollPlan.employeeCost) * (selectedCoverage === "FAMILY" ? 2.5 : 1))
                    : "$0.00"}
                  /mo
                </span>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEnrollPlan(null)}>
              Cancel
            </Button>
            <Button onClick={handleEnrollSubmit}>
              Confirm Enrollment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ACA Form details modal view */}
      <Dialog open={!!viewingAca} onOpenChange={(v) => { if (!v) setViewingAca(null) }}>
        <DialogContent className="sm:max-w-[650px] max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>IRS Form 1094-C Transmittal Details ({viewingAca?.year})</DialogTitle>
            <DialogDescription>
              Authoritative transmittal records generated for tax year compliance.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-3 text-xs border rounded-lg p-4 bg-muted/10 font-mono">
            <p className="font-bold text-sm border-b pb-2 text-primary">Part I: ALE Member Information</p>
            <div className="grid grid-cols-2 gap-3">
              <p>ALE Member Name: <strong>OrbitaHR Inc.</strong></p>
              <p>EIN: <strong>XX-XXXXXXX</strong></p>
              <p>Full-Time Employee Count: <strong>{viewingAca?.formData?.form1094C_authoritativeTransmittal?.fullTimeEmployeeCount || 0}</strong></p>
              <p>1095-C Forms Attached: <strong>{viewingAca?.formData?.form1094C_authoritativeTransmittal?.totalForm1095CAttached || 0}</strong></p>
            </div>
            <p className="font-bold text-sm border-b pb-2 pt-2 text-primary">Part III: ALE Member Information - Monthly Summary</p>
            <Table>
              <TableHeader>
                <TableRow className="text-[10px]">
                  <TableHead>Month</TableHead>
                  <TableHead>MEC Offer Indicator</TableHead>
                  <TableHead>FT Count</TableHead>
                  <TableHead>Total Count</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="text-[10px]">
                {["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map((m) => (
                  <TableRow key={m}>
                    <TableCell className="font-bold">{m}</TableCell>
                    <TableCell>Yes (95% Offer)</TableCell>
                    <TableCell>{viewingAca?.formData?.form1094C_authoritativeTransmittal?.fullTimeEmployeeCount || 0}</TableCell>
                    <TableCell>{viewingAca?.formData?.form1094C_authoritativeTransmittal?.fullTimeEmployeeCount || 0}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <DialogFooter>
            <Button onClick={() => setViewingAca(null)}>Close View</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Carrier modal */}
      <Dialog open={addCarrierOpen} onOpenChange={setAddCarrierOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Register Carrier Sync Connection</DialogTitle>
            <DialogDescription>Setup a live sync pipeline with your insurance provider.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-3">
            <div className="space-y-2">
              <Label>Carrier / Insurance Name</Label>
              <Input placeholder="e.g. Aetna, Fidelity, Blue Cross" value={newCarrierName} onChange={(e) => setNewCarrierName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Plan Sync Type</Label>
              <Select value={newCarrierType} onValueChange={setNewCarrierType}>
                <SelectTrigger>
                  <SelectValue placeholder="Plan Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="HEALTH">Health</SelectItem>
                  <SelectItem value="DENTAL">Dental</SelectItem>
                  <SelectItem value="VISION">Vision</SelectItem>
                  <SelectItem value="RETIREMENT_401K">401(k) Retirement</SelectItem>
                  <SelectItem value="HSA">HSA</SelectItem>
                  <SelectItem value="FSA">FSA</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Synchronize Interval</Label>
              <Select value={newCarrierInterval} onValueChange={setNewCarrierInterval}>
                <SelectTrigger>
                  <SelectValue placeholder="Interval" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="DAILY">Daily</SelectItem>
                  <SelectItem value="WEEKLY">Weekly</SelectItem>
                  <SelectItem value="MANUAL">Manual Only</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddCarrierOpen(false)}>Cancel</Button>
            <Button onClick={handleCreateCarrier} disabled={!newCarrierName}>Register Connection</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <BenefitPlanSheet
        open={planSheetOpen}
        onClose={() => {
          setPlanSheetOpen(false)
          setEditingPlan(null)
        }}
        mode={editingPlan ? "edit" : "create"}
        plan={editingPlan}
        onSubmit={handlePlanSubmit}
      />

      {/* Delete confirm dialog */}
      <AlertDialog open={!!deletePlan} onOpenChange={(v) => { if (!v) setDeletePlan(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("dialogs.delete_plan")}</AlertDialogTitle>
            <AlertDialogDescription>
              <strong>{deletePlan?.name}</strong> {t("dialogs.delete_desc")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>{t("common.cancel", { ns: "common" })}</AlertDialogCancel>
            <AlertDialogAction disabled={deleting} onClick={handleDeletePlan} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {t("common.delete", { ns: "common" })}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

export default function BenefitsPage() {
  return (
    <ProtectedRoute>
      <BenefitsContent />
    </ProtectedRoute>
  )
}
