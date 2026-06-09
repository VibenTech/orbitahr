"use client"

import { useState, useEffect } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import { apiClient } from "@/lib/api"
import { useUser } from "@/lib/stores/auth-store"
import { useEmployees } from "@/lib/hooks/use-employees"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { TableSkeleton, CardGridSkeleton } from "@/components/ui/skeletons"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  Users,
  Plus,
  Trash2,
  TrendingUp,
  Target,
  Clock,
  ShieldAlert,
  ArrowRightLeft,
  Briefcase,
  Layers,
  Sparkles,
  Search,
  FileText,
  DollarSign,
  ChevronRight,
  TrendingDown,
  Award,
  Zap,
  Globe
} from "lucide-react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend
} from "recharts"

function WorkforceContent() {
  const { t } = useTranslation()
  const user = useUser()
  const qc = useQueryClient()
  const isHr = user?.role === "HR" || user?.role === "ADMIN"
  const isManager = user?.role === "MANAGER"
  const { data: employees = [] } = useEmployees({ limit: 400 })

  const [activeTab, setActiveTab] = useState("dashboard")

  // Budgets & Scenarios States
  const [departments, setDepartments] = useState<any[]>([])
  const [roles, setRoles] = useState<any[]>([])
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>("")
  const [budgetOpen, setBudgetOpen] = useState(false)
  const [scenarioOpen, setScenarioOpen] = useState(false)
  const [deptOpen, setDeptOpen] = useState(false)
  const [posOpen, setPosOpen] = useState(false)
  const [headcountOpen, setHeadcountOpen] = useState(false)
  const [skillOpen, setSkillOpen] = useState(false)
  const [linkHireOpen, setLinkHireOpen] = useState(false)
  const [employeeSkillOpen, setEmployeeSkillOpen] = useState(false)

  // Budget Form
  const [budDeptId, setBudDeptId] = useState("")
  const [budYear, setBudYear] = useState("2026")
  const [budAmount, setBudAmount] = useState("")
  const [budQuarter, setBudQuarter] = useState("FULL_YEAR")

  // Scenario Form
  const [scenName, setScenName] = useState("")
  const [scenDesc, setScenDesc] = useState("")
  const [scenBudget, setScenBudget] = useState("")

  // Sandbox Dept Form
  const [sbDeptName, setSbDeptName] = useState("")
  const [sbDeptDesc, setSbDeptDesc] = useState("")
  const [sbDeptManagerId, setSbDeptManagerId] = useState("")
  const [sbDeptParentId, setSbDeptParentId] = useState("")

  // Sandbox Position Form
  const [sbPosTitle, setSbPosTitle] = useState("")
  const [sbPosDesc, setSbPosDesc] = useState("")
  const [sbPosSalary, setSbPosSalary] = useState("")
  const [sbPosDeptId, setSbPosDeptId] = useState("")
  const [sbPosRoleId, setSbPosRoleId] = useState("")
  const [sbPosCount, setSbPosCount] = useState("1")

  // Headcount Request Form
  const [hcDeptId, setHcDeptId] = useState("")
  const [hcTitle, setHcTitle] = useState("")
  const [hcSalary, setHcSalary] = useState("")
  const [hcDate, setHcDate] = useState("")

  // Global Skill Form
  const [skName, setSkName] = useState("")
  const [skCategory, setSkCategory] = useState("Technical")
  const [skDesc, setSkDesc] = useState("")

  // Link Hired User Form
  const [selectedRequestId, setSelectedRequestId] = useState("")
  const [hiredUserId, setHiredUserId] = useState("")

  // Employee Skill Form
  const [empSkillUserId, setEmpSkillUserId] = useState("")
  const [empSkillId, setEmpSkillId] = useState("")
  const [empSkillLevel, setEmpSkillLevel] = useState("3")

  // Initial Data Fetching
  useEffect(() => {
    void apiClient.getDepartments({ isActive: true }).then((r) => {
      if (r.success && Array.isArray(r.data)) setDepartments(r.data)
    })
    void apiClient.getRoles().then((r) => {
      if (r.success && Array.isArray(r.data)) setRoles(r.data)
    })
  }, [])

  // ── Queries ──
  const { data: orgAnalytics, isLoading: loadingAnalytics } = useQuery({
    queryKey: ["workforce-analytics"],
    queryFn: async () => {
      const r = await apiClient.getWorkforceAnalytics()
      if (!r.success) throw new Error(r.message)
      return r.data
    },
    enabled: isHr
  })

  const { data: onaData = [], isLoading: loadingOna } = useQuery({
    queryKey: ["workforce-ona"],
    queryFn: async () => {
      const r = await apiClient.getWorkforceONA()
      if (!r.success) throw new Error(r.message)
      return r.data || []
    },
    enabled: isHr
  })

  const { data: scenarios = [], isLoading: loadingScenarios } = useQuery({
    queryKey: ["workforce-scenarios"],
    queryFn: async () => {
      const r = await apiClient.getWorkforceScenarios()
      if (!r.success) throw new Error(r.message)
      return r.data || []
    },
    enabled: isHr
  })

  const { data: selectedScenario, isLoading: loadingScenarioDetail } = useQuery({
    queryKey: ["workforce-scenario", selectedScenarioId],
    queryFn: async () => {
      if (!selectedScenarioId) return null
      const r = await apiClient.getWorkforceScenario(selectedScenarioId)
      if (!r.success) throw new Error(r.message)
      return r.data
    },
    enabled: !!selectedScenarioId && isHr
  })

  const { data: budgets = [], isLoading: loadingBudgets } = useQuery({
    queryKey: ["workforce-budgets"],
    queryFn: async () => {
      const r = await apiClient.listDepartmentBudgets()
      if (!r.success) throw new Error(r.message)
      return r.data || []
    },
    enabled: isHr
  })

  const { data: forecastData, isLoading: loadingForecast } = useQuery({
    queryKey: ["workforce-forecast"],
    queryFn: async () => {
      const r = await apiClient.getHeadcountForecast()
      if (!r.success) throw new Error(r.message)
      return r.data
    }
  })

  const { data: headcountRequests = [], isLoading: loadingHeadcounts } = useQuery({
    queryKey: ["workforce-headcounts"],
    queryFn: async () => {
      const r = await apiClient.listHeadcountRequests()
      if (!r.success) throw new Error(r.message)
      return r.data || []
    }
  })

  const { data: skills = [], isLoading: loadingSkills } = useQuery({
    queryKey: ["workforce-skills"],
    queryFn: async () => {
      const r = await apiClient.listSkills()
      if (!r.success) throw new Error(r.message)
      return r.data || []
    }
  })

  const { data: gapAnalysis = [], isLoading: loadingGap } = useQuery({
    queryKey: ["workforce-gap-analysis"],
    queryFn: async () => {
      const r = await apiClient.getSkillsGapAnalysis()
      if (!r.success) throw new Error(r.message)
      return r.data || []
    }
  })

  // Set default scenario selection
  useEffect(() => {
    if (scenarios.length > 0 && !selectedScenarioId) {
      setSelectedScenarioId(scenarios[0].id)
    }
  }, [scenarios, selectedScenarioId])

  // ── Mutations ──
  const addBudget = useMutation({
    mutationFn: async (data: any) => {
      const r = await apiClient.upsertDepartmentBudget(data)
      if (!r.success) throw new Error(r.message)
      return r.data
    },
    onSuccess: () => {
      toast.success(t("workforce.toast.budget_saved"))
      setBudgetOpen(false)
      void qc.invalidateQueries({ queryKey: ["workforce-budgets"] })
      void qc.invalidateQueries({ queryKey: ["workforce-forecast"] })
    },
    onError: (e: any) => toast.error(e.message)
  })

  const createScenario = useMutation({
    mutationFn: async (data: any) => {
      const r = await apiClient.createWorkforceScenario(data)
      if (!r.success) throw new Error(r.message)
      return r.data
    },
    onSuccess: (data) => {
      toast.success("Sandbox scenario created successfully.")
      setScenarioOpen(false)
      setSelectedScenarioId(data.id)
      void qc.invalidateQueries({ queryKey: ["workforce-scenarios"] })
    },
    onError: (e: any) => toast.error(e.message)
  })

  const applyScenario = useMutation({
    mutationFn: async (id: string) => {
      const r = await apiClient.applyWorkforceScenario(id)
      if (!r.success) throw new Error(r.message)
      return r.data
    },
    onSuccess: () => {
      toast.success(t("workforce.toast.scenario_applied"))
      void qc.invalidateQueries({ queryKey: ["workforce-scenarios"] })
      void qc.invalidateQueries({ queryKey: ["workforce-scenario"] })
      void qc.invalidateQueries({ queryKey: ["workforce-forecast"] })
      // Refresh local departments
      void apiClient.getDepartments({ isActive: true }).then((r) => {
        if (r.success && Array.isArray(r.data)) setDepartments(r.data)
      })
    },
    onError: (e: any) => toast.error(e.message)
  })

  const addSandboxDept = useMutation({
    mutationFn: async (data: any) => {
      const r = await apiClient.createScenarioDepartment(selectedScenarioId, data)
      if (!r.success) throw new Error(r.message)
      return r.data
    },
    onSuccess: () => {
      toast.success("Sandbox department created.")
      setDeptOpen(false)
      void qc.invalidateQueries({ queryKey: ["workforce-scenario", selectedScenarioId] })
    },
    onError: (e: any) => toast.error(e.message)
  })

  const addSandboxPos = useMutation({
    mutationFn: async (data: any) => {
      const r = await apiClient.createScenarioPosition(selectedScenarioId, data)
      if (!r.success) throw new Error(r.message)
      return r.data
    },
    onSuccess: () => {
      toast.success("Sandbox position created.")
      setPosOpen(false)
      void qc.invalidateQueries({ queryKey: ["workforce-scenario", selectedScenarioId] })
    },
    onError: (e: any) => toast.error(e.message)
  })

  const addHeadcount = useMutation({
    mutationFn: async (data: any) => {
      const r = await apiClient.createHeadcountRequest(data)
      if (!r.success) throw new Error(r.message)
      return r.data
    },
    onSuccess: () => {
      toast.success(t("workforce.toast.headcount_created"))
      setHeadcountOpen(false)
      void qc.invalidateQueries({ queryKey: ["workforce-headcounts"] })
      void qc.invalidateQueries({ queryKey: ["workforce-forecast"] })
    },
    onError: (e: any) => toast.error(e.message)
  })

  const linkHire = useMutation({
    mutationFn: async ({ id, userId }: { id: string; userId: string }) => {
      const r = await apiClient.updateHeadcountRequest(id, { hiredUserId: userId, status: "HIRED" })
      if (!r.success) throw new Error(r.message)
      return r.data
    },
    onSuccess: () => {
      toast.success("Hired profile successfully linked!")
      setLinkHireOpen(false)
      void qc.invalidateQueries({ queryKey: ["workforce-headcounts"] })
      void qc.invalidateQueries({ queryKey: ["workforce-forecast"] })
    },
    onError: (e: any) => toast.error(e.message)
  })

  const addGlobalSkill = useMutation({
    mutationFn: async (data: any) => {
      const r = await apiClient.createSkill(data)
      if (!r.success) throw new Error(r.message)
      return r.data
    },
    onSuccess: () => {
      toast.success(t("workforce.toast.skill_created"))
      setSkillOpen(false)
      void qc.invalidateQueries({ queryKey: ["workforce-skills"] })
    },
    onError: (e: any) => toast.error(e.message)
  })

  const addEmployeeSkill = useMutation({
    mutationFn: async (data: any) => {
      const r = await apiClient.upsertEmployeeSkill(empSkillUserId, { skillId: data.skillId, level: data.level })
      if (!r.success) throw new Error(r.message)
      return r.data
    },
    onSuccess: () => {
      toast.success("Employee skill competency updated.")
      setEmployeeSkillOpen(false)
      void qc.invalidateQueries({ queryKey: ["workforce-gap-analysis"] })
    },
    onError: (e: any) => toast.error(e.message)
  })

  // Format currency helper
  const fmt = (val: number) => {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(val)
  }

  // Pre-seed form variables helper
  const openLinkHire = (requestId: string) => {
    setSelectedRequestId(requestId)
    setHiredUserId("")
    setLinkHireOpen(true)
  }

  const openAddEmployeeSkill = (userId: string) => {
    setEmpSkillUserId(userId)
    setEmpSkillId("")
    setEmpSkillLevel("3")
    setEmployeeSkillOpen(true)
  }

  // Render chart data from forecast query
  const chartData = forecastData?.breakdown?.map((item: any) => ({
    name: item.departmentName,
    "Budget Limit": item.budget,
    "Spent (Payroll)": item.actualPayroll,
    "Forecast (Hiring)": item.forecastedCost
  })) || []

  // Check Silos from ONA matrix (density score < 10)
  const silos = onaData.filter((item: any) => item.score < 10 && item.sourceDept !== item.targetDept)

  return (
    <div className="space-y-6">
      {/* ── HEADER ── */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-border/60">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <TrendingUp className="h-6 w-6 text-indigo-500" />
            {t("workforce.title")}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {t("workforce.subtitle")}
          </p>
        </div>
        {isHr && (
          <div className="flex items-center gap-2">
            <Button
              onClick={() => setBudgetOpen(true)}
              variant="outline"
              className="text-xs h-9 rounded-lg flex items-center gap-1.5 shadow-sm"
            >
              <DollarSign className="h-4 w-4" />
              {t("workforce.headcounts.new_budget")}
            </Button>
            <Button
              onClick={() => setScenarioOpen(true)}
              className="bg-indigo-600 text-white hover:bg-indigo-700 text-xs h-9 rounded-lg flex items-center gap-1.5 shadow-md shadow-indigo-500/10"
            >
              <Plus className="h-4 w-4" />
              {t("workforce.scenarios.create_btn")}
            </Button>
          </div>
        )}
      </div>

      {/* ── TABS ── */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2 lg:grid-cols-5 bg-muted/60 p-1 rounded-xl">
          <TabsTrigger value="dashboard" className="text-xs font-semibold rounded-lg py-2">
            {t("workforce.tabs.dashboard")}
          </TabsTrigger>
          <TabsTrigger value="scenarios" className="text-xs font-semibold rounded-lg py-2" disabled={!isHr}>
            {t("workforce.tabs.scenarios")}
          </TabsTrigger>
          <TabsTrigger value="headcounts" className="text-xs font-semibold rounded-lg py-2">
            {t("workforce.tabs.headcounts")}
          </TabsTrigger>
          <TabsTrigger value="skills" className="text-xs font-semibold rounded-lg py-2">
            {t("workforce.tabs.skills")}
          </TabsTrigger>
          <TabsTrigger value="ona" className="text-xs font-semibold rounded-lg py-2" disabled={!isHr}>
            {t("workforce.tabs.ona")}
          </TabsTrigger>
        </TabsList>

        {/* ── Tab Content: Dashboard & Budgets ── */}
        <TabsContent value="dashboard" className="space-y-6 mt-4">
          {isHr ? (
            loadingAnalytics ? (
              <CardGridSkeleton count={4} />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="shadow-sm border-border/60 hover:shadow-md transition-all">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs text-muted-foreground uppercase">{t("workforce.dashboard.total_employees")}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{orgAnalytics?.totalEmployees ?? 0}</div>
                    <p className="text-[10px] text-muted-foreground flex items-center gap-1 mt-1">
                      <Users className="h-3 w-3 text-indigo-500" />
                      Active workforce staff
                    </p>
                  </CardContent>
                </Card>

                <Card className="shadow-sm border-border/60 hover:shadow-md transition-all">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs text-muted-foreground uppercase">{t("workforce.dashboard.ratio")}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">1 : {orgAnalytics?.avgSpanOfControl ?? 0}</div>
                    <p className="text-[10px] text-muted-foreground flex items-center gap-1 mt-1">
                      <Sparkles className="h-3 w-3 text-indigo-500" />
                      Manager-to-individual-contributor ratio
                    </p>
                  </CardContent>
                </Card>

                <Card className="shadow-sm border-border/60 hover:shadow-md transition-all">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs text-muted-foreground uppercase">{t("workforce.dashboard.max_depth")}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{orgAnalytics?.maxDepth ?? 0} levels</div>
                    <p className="text-[10px] text-muted-foreground flex items-center gap-1 mt-1">
                      <Layers className="h-3 w-3 text-indigo-500" />
                      Organization reporting depth
                    </p>
                  </CardContent>
                </Card>

                <Card className="shadow-sm border-border/60 hover:shadow-md transition-all">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs text-muted-foreground uppercase">{t("workforce.dashboard.vacancies")}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-indigo-600">
                      {forecastData?.totals?.vacanciesCount ?? 0}
                    </div>
                    <p className="text-[10px] text-muted-foreground flex items-center gap-1 mt-1">
                      <Briefcase className="h-3 w-3 text-indigo-500" />
                      Planned open recruiting demands
                    </p>
                  </CardContent>
                </Card>
              </div>
            )
          ) : (
            <Alert className="bg-indigo-500/10 border-indigo-200">
              <Zap className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <AlertTitle className="text-xs font-bold">Manager Hub View</AlertTitle>
              <AlertDescription className="text-xs text-muted-foreground mt-1">
                You are viewing workforce budgeting metrics for your scope of management.
              </AlertDescription>
            </Alert>
          )}

          {/* Chart Section */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2 shadow-sm border-border/60">
              <CardHeader>
                <CardTitle className="text-base font-bold">{t("workforce.dashboard.reconcile_title")}</CardTitle>
                <CardDescription>Reconciling actual salaries plus forecasted hires against department budget caps.</CardDescription>
              </CardHeader>
              <CardContent>
                {loadingForecast ? (
                  <div className="h-80 flex items-center justify-center text-xs text-muted-foreground">Loading chart...</div>
                ) : chartData.length === 0 ? (
                  <div className="h-80 flex items-center justify-center text-xs text-muted-foreground">No budget records found. Add a department budget to start.</div>
                ) : (
                  <div className="h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                        <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 10 }} />
                        <RechartsTooltip formatter={(v) => fmt(Number(v))} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="Spent (Payroll)" stackId="a" fill="#3b82f6" />
                        <Bar dataKey="Forecast (Hiring)" stackId="a" fill="#818cf8" />
                        <Bar dataKey="Budget Limit" fill="#10b981" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="shadow-sm border-border/60">
              <CardHeader>
                <CardTitle className="text-base font-bold">Department Budget List</CardTitle>
                <CardDescription>Allocated operational caps for default year.</CardDescription>
              </CardHeader>
              <CardContent>
                {loadingBudgets ? (
                  <TableSkeleton rows={4} />
                ) : budgets.length === 0 ? (
                  <div className="text-center py-10 text-muted-foreground text-xs">No budgets registered.</div>
                ) : (
                  <div className="space-y-4 max-h-[320px] overflow-y-auto pr-1">
                    {budgets.map((b: any) => (
                      <div key={b.id} className="flex justify-between items-center p-3 rounded-lg border border-border/50 bg-background/60 text-xs">
                        <div>
                          <p className="font-bold text-foreground">{b.department?.name}</p>
                          <p className="text-[10px] text-muted-foreground">FY{b.fiscalYear} {b.quarter ? `• ${b.quarter}` : ""}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">{fmt(Number(b.amount))}</span>
                          {isHr && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-rose-500"
                              onClick={() => {
                                if (confirm("Remove budget allocation?")) {
                                  apiClient.deleteDepartmentBudget(b.id).then(() => {
                                    toast.success("Budget removed.");
                                    void qc.invalidateQueries({ queryKey: ["workforce-budgets"] });
                                    void qc.invalidateQueries({ queryKey: ["workforce-forecast"] });
                                  });
                                }
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Detailed table of forecast */}
          <Card className="shadow-sm border-border/60">
            <CardHeader>
              <CardTitle className="text-base font-bold">Financial Reconciliation Breakdown</CardTitle>
              <CardDescription>Department-wise analysis of actual payroll spend vs forecast.</CardDescription>
            </CardHeader>
            <CardContent>
              {loadingForecast ? (
                <TableSkeleton rows={4} />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">{t("workforce.dashboard.dept")}</TableHead>
                      <TableHead className="text-xs">{t("workforce.dashboard.budget_limit")}</TableHead>
                      <TableHead className="text-xs">{t("workforce.dashboard.actual_payroll")}</TableHead>
                      <TableHead className="text-xs">{t("workforce.dashboard.forecast_cost")}</TableHead>
                      <TableHead className="text-xs">{t("workforce.dashboard.projected_spend")}</TableHead>
                      <TableHead className="text-xs">{t("workforce.dashboard.remaining_budget")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {forecastData?.breakdown?.map((item: any) => {
                      const isOverBudget = item.remainingBudget < 0
                      return (
                        <TableRow key={item.departmentId} className="hover:bg-muted/30">
                          <TableCell className="text-xs font-semibold">{item.departmentName}</TableCell>
                          <TableCell className="text-xs">{fmt(item.budget)}</TableCell>
                          <TableCell className="text-xs">{fmt(item.actualPayroll)}</TableCell>
                          <TableCell className="text-xs text-indigo-500">{fmt(item.forecastedCost)}</TableCell>
                          <TableCell className="text-xs font-semibold">{fmt(item.totalProjectedSpend)}</TableCell>
                          <TableCell className={`text-xs font-bold ${isOverBudget ? "text-rose-500" : "text-emerald-500"}`}>
                            {fmt(item.remainingBudget)}
                            {isOverBudget && (
                              <Badge className="ml-2 bg-rose-500/10 text-rose-600 border-rose-200 text-[9px] py-0">Over cap</Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                    {/* Totals row */}
                    {forecastData?.totals && (
                      <TableRow className="bg-muted/40 font-bold border-t-2 border-border/80">
                        <TableCell className="text-xs">{t("workforce.dashboard.totals")}</TableCell>
                        <TableCell className="text-xs">{fmt(forecastData.totals.budget)}</TableCell>
                        <TableCell className="text-xs">{fmt(forecastData.totals.actualPayroll)}</TableCell>
                        <TableCell className="text-xs text-indigo-500">{fmt(forecastData.totals.forecastedCost)}</TableCell>
                        <TableCell className="text-xs font-bold">{fmt(forecastData.totals.totalProjectedSpend)}</TableCell>
                        <TableCell className={`text-xs font-bold ${forecastData.totals.remainingBudget < 0 ? "text-rose-500" : "text-emerald-500"}`}>
                          {fmt(forecastData.totals.remainingBudget)}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Tab Content: Scenario Sandbox Planner ── */}
        <TabsContent value="scenarios" className="space-y-6 mt-4">
          <div className="flex flex-col lg:flex-row gap-6">
            {/* Scenarios lists and forms */}
            <div className="lg:w-1/3 space-y-6">
              <Card className="shadow-sm border-border/60">
                <CardHeader>
                  <CardTitle className="text-base font-bold">Sandbox Scenarios</CardTitle>
                  <CardDescription>Select an active restructuring plan to build sandbox models.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs">{t("workforce.scenarios.status")}</Label>
                    <Select value={selectedScenarioId} onValueChange={setSelectedScenarioId}>
                      <SelectTrigger className="h-9 text-xs rounded-lg">
                        <SelectValue placeholder="Select sandbox..." />
                      </SelectTrigger>
                      <SelectContent>
                        {scenarios.map((s: any) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name} ({s.status === "APPLIED" ? t("workforce.scenarios.applied") : t("workforce.scenarios.draft")})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {loadingScenarioDetail ? (
                    <div className="h-40 flex items-center justify-center text-xs text-muted-foreground">Loading scenario details...</div>
                  ) : selectedScenario ? (
                    <div className="space-y-3 pt-3 border-t border-border/60 text-xs">
                      <div>
                        <span className="font-semibold text-muted-foreground">Name: </span>
                        <span className="font-bold">{selectedScenario.name}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-muted-foreground">Status: </span>
                        <Badge className={`ml-1 text-[10px] py-0 ${selectedScenario.status === "APPLIED" ? "bg-emerald-500/10 text-emerald-600 border-emerald-200" : "bg-amber-500/10 text-amber-600 border-amber-200"}`}>
                          {selectedScenario.status === "APPLIED" ? "Applied" : "Draft Sandbox"}
                        </Badge>
                      </div>
                      <div>
                        <span className="font-semibold text-muted-foreground">Scenario Target Budget: </span>
                        <span className="font-bold text-indigo-500">{selectedScenario.budget ? fmt(Number(selectedScenario.budget)) : "Unlimited"}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-muted-foreground">Description: </span>
                        <p className="text-muted-foreground mt-1 leading-relaxed">{selectedScenario.description || "No description provided."}</p>
                      </div>

                      {selectedScenario.status !== "APPLIED" && (
                        <div className="flex gap-2 pt-2">
                          <Button
                            size="sm"
                            className="w-full text-xs h-8 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg"
                            onClick={() => {
                              if (confirm("Applying this sandbox scenario will create these departments and roles in the live organization. Proceed?")) {
                                applyScenario.mutate(selectedScenario.id)
                              }
                            }}
                          >
                            {t("workforce.scenarios.apply_btn")}
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            className="text-xs h-8 px-2.5 rounded-lg"
                            onClick={() => {
                              if (confirm("Delete this sandbox scenario? All draft departments/positions inside will be deleted.")) {
                                apiClient.deleteWorkforceScenario(selectedScenario.id).then(() => {
                                  toast.success("Scenario deleted.");
                                  setSelectedScenarioId("");
                                  void qc.invalidateQueries({ queryKey: ["workforce-scenarios"] });
                                });
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-center py-6 text-muted-foreground text-xs">{t("workforce.scenarios.no_scenarios")}</div>
                  )}
                </CardContent>
              </Card>

              {selectedScenario && selectedScenario.status !== "APPLIED" && (
                <Card className="shadow-sm border-border/60">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-bold">Sandbox Controls</CardTitle>
                    <CardDescription>Draft departments and positions under this sandbox.</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-2">
                    <Button
                      onClick={() => setDeptOpen(true)}
                      variant="outline"
                      className="text-xs h-9 justify-start gap-1.5"
                    >
                      <Plus className="h-4 w-4 text-indigo-500" />
                      {t("workforce.scenarios.add_dept_btn")}
                    </Button>
                    <Button
                      onClick={() => setPosOpen(true)}
                      variant="outline"
                      className="text-xs h-9 justify-start gap-1.5"
                    >
                      <Plus className="h-4 w-4 text-indigo-500" />
                      {t("workforce.scenarios.add_pos_btn")}
                    </Button>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Sandbox Org Tree Structure */}
            <div className="lg:w-2/3">
              <Card className="shadow-sm border-border/60 h-full">
                <CardHeader>
                  <CardTitle className="text-base font-bold flex items-center gap-2">
                    <Layers className="h-5 w-5 text-indigo-500" />
                    {t("workforce.scenarios.sandbox_chart")}
                  </CardTitle>
                  <CardDescription>Previewing sandboxed layout. Applied layouts reflect on live org charts immediately.</CardDescription>
                </CardHeader>
                <CardContent>
                  {!selectedScenario ? (
                    <div className="text-center py-20 text-muted-foreground text-xs">Create or select a Sandbox Scenario to visualize the restructure.</div>
                  ) : (
                    <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
                      {selectedScenario.departments.length === 0 && selectedScenario.positions.length === 0 ? (
                        <div className="text-center py-20 text-muted-foreground text-xs italic">
                          This sandbox is empty. Add a draft department or position to get started.
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {selectedScenario.departments.map((sd: any) => {
                            const liveManager = employees.find((e: any) => e.id === sd.managerId)
                            return (
                              <div key={sd.id} className="border border-border/60 p-4 rounded-xl bg-background/40 hover:bg-background/80 transition-all shadow-sm">
                                <div className="flex justify-between items-start border-b border-border/60 pb-2 mb-3">
                                  <div>
                                    <h4 className="font-bold text-sm text-foreground flex items-center gap-2">
                                      {sd.name}
                                      <Badge className="bg-indigo-500/10 text-indigo-600 border-indigo-200 text-[9px] py-0">Sandbox Dept</Badge>
                                    </h4>
                                    {sd.description && <p className="text-[10px] text-muted-foreground mt-0.5">{sd.description}</p>}
                                    {liveManager && (
                                      <p className="text-[10px] text-muted-foreground mt-1">
                                        Draft Manager: <span className="font-semibold">{liveManager.firstName} {liveManager.lastName}</span>
                                      </p>
                                    )}
                                  </div>
                                  {selectedScenario.status !== "APPLIED" && (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-6 w-6 text-rose-500"
                                      onClick={() => {
                                        if (confirm("Remove this sandbox department and all positions under it?")) {
                                          apiClient.deleteScenarioDepartment(selectedScenarioId, sd.id).then(() => {
                                            toast.success("Sandbox department removed.");
                                            void qc.invalidateQueries({ queryKey: ["workforce-scenario", selectedScenarioId] });
                                          });
                                        }
                                      }}
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  )}
                                </div>

                                <div className="space-y-2 pl-4 border-l border-indigo-500/30">
                                  {sd.positions.map((sp: any) => (
                                    <div key={sp.id} className="flex justify-between items-center p-2 rounded bg-background/50 border border-border/40 text-xs">
                                      <div>
                                        <span className="font-bold text-foreground">{sp.title}</span>
                                        <span className="text-[10px] text-muted-foreground ml-2">FTE count: {sp.count}</span>
                                        {sp.basicSalary && (
                                          <span className="text-[10px] text-muted-foreground ml-2">Estimated base: {fmt(Number(sp.basicSalary))}</span>
                                        )}
                                      </div>
                                      {selectedScenario.status !== "APPLIED" && (
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          className="h-5 w-5 text-rose-500"
                                          onClick={() => {
                                            if (confirm("Remove this sandbox position?")) {
                                              apiClient.deleteScenarioPosition(selectedScenarioId, sp.id).then(() => {
                                                toast.success("Sandbox position removed.");
                                                void qc.invalidateQueries({ queryKey: ["workforce-scenario", selectedScenarioId] });
                                              });
                                            }
                                          }}
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </Button>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )
                          })}

                          {/* Unassigned sandbox roles */}
                          {selectedScenario.positions.length > 0 && (
                            <div className="border border-border/40 p-4 rounded-xl bg-background/20">
                              <h5 className="font-bold text-xs text-muted-foreground mb-3 uppercase tracking-wider">Unassigned Sandbox Positions</h5>
                              <div className="space-y-2">
                                {selectedScenario.positions.map((sp: any) => (
                                  <div key={sp.id} className="flex justify-between items-center p-2 rounded bg-background border border-border/40 text-xs">
                                    <div>
                                      <span className="font-bold text-foreground">{sp.title}</span>
                                      <span className="text-[10px] text-muted-foreground ml-2">FTE count: {sp.count}</span>
                                      {sp.basicSalary && (
                                        <span className="text-[10px] text-muted-foreground ml-2">Estimated base: {fmt(Number(sp.basicSalary))}</span>
                                      )}
                                    </div>
                                    {selectedScenario.status !== "APPLIED" && (
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-5 w-5 text-rose-500"
                                        onClick={() => {
                                          if (confirm("Remove this sandbox position?")) {
                                            apiClient.deleteScenarioPosition(selectedScenarioId, sp.id).then(() => {
                                              toast.success("Sandbox position removed.");
                                              void qc.invalidateQueries({ queryKey: ["workforce-scenario", selectedScenarioId] });
                                            });
                                          }
                                        }}
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </Button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* ── Tab Content: Headcount Tracker ── */}
        <TabsContent value="headcounts" className="space-y-6 mt-4">
          <Card className="shadow-sm border-border/60">
            <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-border/40">
              <div>
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <Briefcase className="h-5 w-5 text-indigo-500" />
                  {t("workforce.headcounts.header")}
                </CardTitle>
                <CardDescription>Forecast and track upcoming hiring demands and link hired employees to headcount records.</CardDescription>
              </div>
              {isHr && (
                <Button
                  onClick={() => setHeadcountOpen(true)}
                  className="bg-indigo-600 text-white hover:bg-indigo-700 text-xs h-9 rounded-lg flex items-center gap-1.5 shadow-sm"
                >
                  <Plus className="h-4 w-4" />
                  {t("workforce.headcounts.create_btn")}
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {loadingHeadcounts ? (
                <TableSkeleton rows={4} />
              ) : headcountRequests.length === 0 ? (
                <div className="text-center py-20 text-muted-foreground text-xs italic">{t("workforce.headcounts.no_requests")}</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">{t("workforce.headcounts.title")}</TableHead>
                      <TableHead className="text-xs">{t("workforce.dashboard.dept")}</TableHead>
                      <TableHead className="text-xs">{t("workforce.headcounts.salary")}</TableHead>
                      <TableHead className="text-xs">{t("workforce.headcounts.date")}</TableHead>
                      <TableHead className="text-xs">{t("workforce.headcounts.status")}</TableHead>
                      <TableHead className="text-xs">{t("workforce.headcounts.hired_user")}</TableHead>
                      {isHr && <TableHead className="text-xs text-right">Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {headcountRequests.map((r: any) => {
                      const dateStr = new Date(r.targetHireDate).toLocaleDateString()
                      return (
                        <TableRow key={r.id} className="hover:bg-muted/30">
                          <TableCell className="text-xs font-semibold">{r.title}</TableCell>
                          <TableCell className="text-xs">{r.department?.name}</TableCell>
                          <TableCell className="text-xs">{fmt(Number(r.salary))}</TableCell>
                          <TableCell className="text-xs">{dateStr}</TableCell>
                          <TableCell className="text-xs">
                            <Badge className={`text-[10px] py-0 ${
                              r.status === "HIRED" ? "bg-emerald-500/10 text-emerald-600 border-emerald-200" :
                              r.status === "APPROVED" ? "bg-indigo-500/10 text-indigo-600 border-indigo-200" :
                              r.status === "RECRUITING" ? "bg-blue-500/10 text-blue-600 border-blue-200" :
                              r.status === "CANCELLED" ? "bg-rose-500/10 text-rose-600 border-rose-200" :
                              "bg-muted text-muted-foreground"
                            }`}>
                              {r.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs font-semibold text-indigo-600">
                            {r.hiredUser ? `${r.hiredUser.firstName} ${r.hiredUser.lastName}` : "-"}
                          </TableCell>
                          {isHr && (
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1">
                                {r.status !== "HIRED" && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="text-[10px] h-7 px-2 rounded"
                                    onClick={() => openLinkHire(r.id)}
                                  >
                                    {t("workforce.headcounts.link_hire_btn")}
                                  </Button>
                                )}
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-rose-500"
                                  onClick={() => {
                                    if (confirm("Delete headcount demand?")) {
                                      apiClient.deleteHeadcountRequest(r.id).then(() => {
                                        toast.success("Demand deleted.");
                                        void qc.invalidateQueries({ queryKey: ["workforce-headcounts"] });
                                        void qc.invalidateQueries({ queryKey: ["workforce-forecast"] });
                                      });
                                    }
                                  }}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </TableCell>
                          )}
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Tab Content: Skills Gap Matrix ── */}
        <TabsContent value="skills" className="space-y-6 mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Skills directory */}
            <div className="lg:w-1/3">
              <Card className="shadow-sm border-border/60">
                <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-border/40">
                  <div>
                    <CardTitle className="text-base font-bold flex items-center gap-2">
                      <Target className="h-5 w-5 text-indigo-500" />
                      Skills Directory
                    </CardTitle>
                    <CardDescription>Unified directory of organizational skills.</CardDescription>
                  </div>
                  {isHr && (
                    <Button
                      size="sm"
                      onClick={() => setSkillOpen(true)}
                      className="bg-indigo-600 text-white hover:bg-indigo-700 text-xs h-8 rounded-lg"
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="pt-4">
                  {loadingSkills ? (
                    <TableSkeleton rows={4} />
                  ) : skills.length === 0 ? (
                    <div className="text-center py-10 text-muted-foreground text-xs">No skills registered.</div>
                  ) : (
                    <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                      {skills.map((s: any) => (
                        <div key={s.id} className="flex justify-between items-start p-2.5 rounded-lg border border-border/50 bg-background/50 text-xs hover:bg-background/80 transition-all">
                          <div>
                            <p className="font-bold text-foreground">{s.name}</p>
                            <Badge className="mt-1 text-[9px] py-0 bg-indigo-500/10 text-indigo-600 border-indigo-200">{s.category}</Badge>
                            {s.description && <p className="text-[10px] text-muted-foreground mt-1 leading-relaxed">{s.description}</p>}
                          </div>
                          {isHr && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-rose-500"
                              onClick={() => {
                                if (confirm(`Remove ${s.name} from skills directory?`)) {
                                  apiClient.deleteSkill(s.id).then(() => {
                                    toast.success("Skill deleted.");
                                    void qc.invalidateQueries({ queryKey: ["workforce-skills"] });
                                    void qc.invalidateQueries({ queryKey: ["workforce-gap-analysis"] });
                                  });
                                }
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Gap Analysis Matrix */}
            <div className="lg:col-span-2">
              <Card className="shadow-sm border-border/60">
                <CardHeader>
                  <CardTitle className="text-base font-bold flex items-center gap-2">
                    <Award className="h-5 w-5 text-indigo-500" />
                    {t("workforce.skills.gap_report")}
                  </CardTitle>
                  <CardDescription>Matching employee skill assessments against benchmark position requirements.</CardDescription>
                </CardHeader>
                <CardContent>
                  {loadingGap ? (
                    <TableSkeleton rows={4} />
                  ) : gapAnalysis.length === 0 ? (
                    <div className="text-center py-20 text-muted-foreground text-xs italic">{t("workforce.skills.no_gaps")}</div>
                  ) : (
                    <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
                      {gapAnalysis.map((item: any) => {
                        const hasGaps = item.totalGapScore > 0
                        return (
                          <div key={item.userId} className="border border-border/60 p-4 rounded-xl bg-background/50 hover:bg-background/80 transition-all shadow-sm">
                            <div className="flex justify-between items-center border-b border-border/60 pb-2 mb-3">
                              <div>
                                <h4 className="font-bold text-xs text-foreground">{item.userName}</h4>
                                <p className="text-[10px] text-muted-foreground">
                                  Position: <span className="font-semibold">{item.positionTitle}</span> • Department: {item.departmentName}
                                </p>
                              </div>
                              <div className="flex items-center gap-2">
                                <Badge className={`text-[10px] py-0 ${hasGaps ? "bg-rose-500/15 text-rose-600 border-rose-200" : "bg-emerald-500/10 text-emerald-600 border-emerald-200"}`}>
                                  {hasGaps ? `Benchmark Deficit: -${item.totalGapScore}` : "Satisfies Benchmark"}
                                </Badge>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="text-[10px] h-7 px-2 rounded"
                                  onClick={() => openAddEmployeeSkill(item.userId)}
                                >
                                  Update Ratings
                                </Button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                              {item.gaps.map((g: any) => {
                                const isDeficient = g.gap < 0
                                return (
                                  <div key={g.skillId} className="flex justify-between items-center p-2 rounded bg-background border border-border/40 text-[10px]">
                                    <div>
                                      <p className="font-semibold text-foreground">{g.skillName}</p>
                                      <p className="text-[9px] text-muted-foreground">{g.category}</p>
                                    </div>
                                    <div className="text-right">
                                      <p className="text-muted-foreground">
                                        Req: {g.requiredLevel} • Act: {g.actualLevel}
                                      </p>
                                      <span className={`font-bold ${isDeficient ? "text-rose-500" : "text-emerald-500"}`}>
                                        {isDeficient ? `Gap: ${g.gap}` : `Gap: +${g.gap}`}
                                      </span>
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* ── Tab Content: ONA Heatmap ── */}
        <TabsContent value="ona" className="space-y-6 mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2 shadow-sm border-border/60">
              <CardHeader>
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <Globe className="h-5 w-5 text-indigo-500" />
                  {t("workforce.ona.header")}
                </CardTitle>
                <CardDescription>{t("workforce.ona.collaboration_desc")}</CardDescription>
              </CardHeader>
              <CardContent>
                {loadingOna ? (
                  <div className="h-80 flex items-center justify-center text-xs text-muted-foreground">Loading matrix...</div>
                ) : onaData.length === 0 ? (
                  <div className="h-80 flex items-center justify-center text-xs text-muted-foreground italic">{t("workforce.ona.empty")}</div>
                ) : (
                  <div className="space-y-6">
                    {/* Matrix Grid Heatmap */}
                    <div className="overflow-x-auto pb-4">
                      <div className="min-w-[500px]">
                        {/* We group list into unique source and target depts */}
                        {(() => {
                          const srcDepts = Array.from(new Set(onaData.map((d: any) => d.sourceDept)))
                          const trgDepts = Array.from(new Set(onaData.map((d: any) => d.targetDept)))

                          return (
                            <div className="space-y-1 text-[10px]">
                              {/* Header row */}
                              <div className="flex">
                                <div className="w-28 font-bold text-muted-foreground truncate pr-2">Depts</div>
                                {trgDepts.map((td: any) => (
                                  <div key={td} className="w-20 font-bold text-center truncate px-1 text-muted-foreground">
                                    {td}
                                  </div>
                                ))}
                              </div>

                              {/* Data Rows */}
                              {srcDepts.map((sd: any) => (
                                <div key={sd} className="flex items-center">
                                  <div className="w-28 font-bold truncate pr-2 text-foreground">{sd}</div>
                                  {trgDepts.map((td: any) => {
                                    const match = onaData.find((item: any) => item.sourceDept === sd && item.targetDept === td)
                                    const score = match ? match.score : 0
                                    
                                    // Generate HSL color based on score (indigo shades: score 0 is background, score 100 is deep indigo)
                                    // H: 243 (indigo), S: 75%, L: ranges from 95% (light) to 40% (dark)
                                    const L = 95 - (score * 0.45)
                                    const cellColor = `hsl(243, 75%, ${L}%)`
                                    const textColor = L < 60 ? "#ffffff" : "#1e1b4b"

                                    return (
                                      <div
                                        key={td}
                                        className="w-20 h-10 flex items-center justify-center border border-border/20 rounded font-medium shadow-sm transition-all"
                                        style={{ backgroundColor: cellColor, color: textColor }}
                                        title={`${sd} ⟷ ${td}: ${score}%`}
                                      >
                                        {score}%
                                      </div>
                                    )
                                  })}
                                </div>
                              ))}
                            </div>
                          )
                        })()}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-4 text-[10px] text-muted-foreground pr-4">
                      <div className="flex items-center gap-1.5">
                        <div className="w-4 h-4 rounded border border-border/20" style={{ backgroundColor: "hsl(243, 75%, 95%)" }}></div>
                        <span>Silo (0-10%)</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="w-4 h-4 rounded border border-border/20" style={{ backgroundColor: "hsl(243, 75%, 72.5%)" }}></div>
                        <span>Moderate (40-60%)</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="w-4 h-4 rounded border border-border/20" style={{ backgroundColor: "hsl(243, 75%, 50%)" }}></div>
                        <span>High (80-100%)</span>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="shadow-sm border-border/60">
              <CardHeader>
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5 text-indigo-500" />
                  {t("workforce.ona.silo_title")}
                </CardTitle>
                <CardDescription>Flagging low direct collaboration between departments.</CardDescription>
              </CardHeader>
              <CardContent>
                {loadingOna ? (
                  <TableSkeleton rows={3} />
                ) : silos.length === 0 ? (
                  <div className="text-center py-10 text-muted-foreground text-xs italic">No structural silos detected. Collaboration network is well balanced!</div>
                ) : (
                  <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
                    {silos.map((s: any, idx: number) => (
                      <div key={idx} className="p-3 rounded-lg border border-rose-100 dark:border-rose-950 bg-rose-500/5 text-xs text-rose-800 dark:text-rose-300 flex items-start gap-2">
                        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-rose-500" />
                        <div>
                          <p className="font-bold">Silo Warning</p>
                          <p className="mt-0.5">
                            <span className="font-semibold">{s.sourceDept}</span> {t("workforce.ona.silo_warning")} <span className="font-semibold">{s.targetDept}</span> (Index: {s.score}%).
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* ── 1. Create Scenario Dialog ── */}
      <Dialog open={scenarioOpen} onOpenChange={setScenarioOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Create Sandbox Scenario</DialogTitle>
            <DialogDescription>Start a draft organizational sandbox scenario to test reorg plans.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label className="text-xs">{t("workforce.scenarios.scenario_name")}</Label>
              <Input
                value={scenName}
                onChange={(e) => setScenName(e.target.value)}
                placeholder="e.g., Q3 Dev Team Expansion"
                className="h-9 text-xs rounded-lg"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t("workforce.scenarios.scenario_budget")}</Label>
              <Input
                type="number"
                value={scenBudget}
                onChange={(e) => setScenBudget(e.target.value)}
                placeholder="e.g. 500000"
                className="h-9 text-xs rounded-lg"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Scenario Description</Label>
              <Textarea
                value={scenDesc}
                onChange={(e) => setScenDesc(e.target.value)}
                placeholder="Detail the target goals of this sandbox reorg..."
                className="text-xs rounded-lg"
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setScenarioOpen(false)} className="text-xs h-9 rounded-lg">Cancel</Button>
            <Button
              className="bg-indigo-600 text-white hover:bg-indigo-700 text-xs h-9 rounded-lg"
              disabled={!scenName}
              onClick={() => {
                createScenario.mutate({
                  name: scenName,
                  description: scenDesc,
                  budget: scenBudget ? Number(scenBudget) : undefined
                })
              }}
            >
              Launch Sandbox
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── 2. Add Department Budget Dialog ── */}
      <Dialog open={budgetOpen} onOpenChange={setBudgetOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">{t("workforce.headcounts.new_budget")}</DialogTitle>
            <DialogDescription>Set or overwrite allocated funding limit for a department.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Select Department</Label>
              <Select value={budDeptId} onValueChange={setBudDeptId}>
                <SelectTrigger className="h-9 text-xs rounded-lg">
                  <SelectValue placeholder="Choose department..." />
                </SelectTrigger>
                <SelectContent>
                  {departments.map((d: any) => (
                    <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t("workforce.headcounts.fiscal_year")}</Label>
              <Input
                value={budYear}
                onChange={(e) => setBudYear(e.target.value)}
                placeholder="2026"
                className="h-9 text-xs rounded-lg"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t("workforce.headcounts.quarter")}</Label>
              <Select value={budQuarter} onValueChange={setBudQuarter}>
                <SelectTrigger className="h-9 text-xs rounded-lg">
                  <SelectValue placeholder="Quarter" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="FULL_YEAR">Full Fiscal Year</SelectItem>
                  <SelectItem value="Q1">Q1 (Jan - Mar)</SelectItem>
                  <SelectItem value="Q2">Q2 (Apr - Jun)</SelectItem>
                  <SelectItem value="Q3">Q3 (Jul - Sep)</SelectItem>
                  <SelectItem value="Q4">Q4 (Oct - Dec)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t("workforce.headcounts.amount")}</Label>
              <Input
                type="number"
                value={budAmount}
                onChange={(e) => setBudAmount(e.target.value)}
                placeholder="e.g. 250000"
                className="h-9 text-xs rounded-lg"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBudgetOpen(false)} className="text-xs h-9 rounded-lg">Cancel</Button>
            <Button
              className="bg-indigo-600 text-white hover:bg-indigo-700 text-xs h-9 rounded-lg"
              disabled={!budDeptId || !budAmount}
              onClick={() => {
                addBudget.mutate({
                  departmentId: budDeptId,
                  fiscalYear: budYear,
                  quarter: budQuarter === "FULL_YEAR" ? undefined : budQuarter,
                  amount: Number(budAmount)
                })
              }}
            >
              {t("workforce.headcounts.save_budget")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── 3. Add Headcount Request Dialog ── */}
      <Dialog open={headcountOpen} onOpenChange={setHeadcountOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">{t("workforce.headcounts.create_btn")}</DialogTitle>
            <DialogDescription>Request a funding vacancy slot for a department.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Target Role Title</Label>
              <Input
                value={hcTitle}
                onChange={(e) => setHcTitle(e.target.value)}
                placeholder="e.g. Senior Backend Engineer"
                className="h-9 text-xs rounded-lg"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Department</Label>
              <Select value={hcDeptId} onValueChange={setHcDeptId}>
                <SelectTrigger className="h-9 text-xs rounded-lg">
                  <SelectValue placeholder="Choose department..." />
                </SelectTrigger>
                <SelectContent>
                  {departments.map((d: any) => (
                    <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Target Compensation (Annual)</Label>
              <Input
                type="number"
                value={hcSalary}
                onChange={(e) => setHcSalary(e.target.value)}
                placeholder="e.g. 120000"
                className="h-9 text-xs rounded-lg"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t("workforce.headcounts.date")}</Label>
              <Input
                type="date"
                value={hcDate}
                onChange={(e) => setHcDate(e.target.value)}
                className="h-9 text-xs rounded-lg"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setHeadcountOpen(false)} className="text-xs h-9 rounded-lg">Cancel</Button>
            <Button
              className="bg-indigo-600 text-white hover:bg-indigo-700 text-xs h-9 rounded-lg"
              disabled={!hcTitle || !hcDeptId || !hcSalary || !hcDate}
              onClick={() => {
                addHeadcount.mutate({
                  departmentId: hcDeptId,
                  title: hcTitle,
                  salary: Number(hcSalary),
                  targetHireDate: hcDate,
                  status: "APPROVED"
                })
              }}
            >
              Submit Demand
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── 4. Add Global Skill Dialog ── */}
      <Dialog open={skillOpen} onOpenChange={setSkillOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">{t("workforce.skills.add_skill_btn")}</DialogTitle>
            <DialogDescription>Register a new competency in the global organizational skills directory.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Skill Name</Label>
              <Input
                value={skName}
                onChange={(e) => setSkName(e.target.value)}
                placeholder="e.g. Docker Containers"
                className="h-9 text-xs rounded-lg"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Category</Label>
              <Select value={skCategory} onValueChange={setSkCategory}>
                <SelectTrigger className="h-9 text-xs rounded-lg">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Technical">Technical</SelectItem>
                  <SelectItem value="Soft Skills">Soft Skills</SelectItem>
                  <SelectItem value="Leadership">Leadership</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Skill Description</Label>
              <Textarea
                value={skDesc}
                onChange={(e) => setSkDesc(e.target.value)}
                placeholder="Describe this skill competency benchmark..."
                className="text-xs rounded-lg"
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSkillOpen(false)} className="text-xs h-9 rounded-lg">Cancel</Button>
            <Button
              className="bg-indigo-600 text-white hover:bg-indigo-700 text-xs h-9 rounded-lg"
              disabled={!skName}
              onClick={() => {
                addGlobalSkill.mutate({
                  name: skName,
                  category: skCategory,
                  description: skDesc
                })
              }}
            >
              Add Skill
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── 5. Add Sandbox Department Dialog ── */}
      <Dialog open={deptOpen} onOpenChange={setDeptOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">{t("workforce.scenarios.add_dept_btn")}</DialogTitle>
            <DialogDescription>Add a sandbox department to this restructuring scenario.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label className="text-xs">{t("workforce.scenarios.add_dept_name")}</Label>
              <Input
                value={sbDeptName}
                onChange={(e) => setSbDeptName(e.target.value)}
                placeholder="e.g. AI Research Labs"
                className="h-9 text-xs rounded-lg"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t("workforce.scenarios.parent_dept")}</Label>
              <Select value={sbDeptParentId} onValueChange={setSbDeptParentId}>
                <SelectTrigger className="h-9 text-xs rounded-lg">
                  <SelectValue placeholder="None (Root Department)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ROOT">None (Root Department)</SelectItem>
                  {selectedScenario?.departments?.map((d: any) => (
                    <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t("workforce.scenarios.dept_manager")}</Label>
              <Select value={sbDeptManagerId} onValueChange={setSbDeptManagerId}>
                <SelectTrigger className="h-9 text-xs rounded-lg">
                  <SelectValue placeholder="Choose employee manager..." />
                </SelectTrigger>
                <SelectContent>
                  {employees.map((e: any) => (
                    <SelectItem key={e.id} value={e.id}>{e.firstName} {e.lastName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Description</Label>
              <Textarea
                value={sbDeptDesc}
                onChange={(e) => setSbDeptDesc(e.target.value)}
                placeholder="Goal profile of this sandbox department..."
                className="text-xs rounded-lg"
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeptOpen(false)} className="text-xs h-9 rounded-lg">Cancel</Button>
            <Button
              className="bg-indigo-600 text-white hover:bg-indigo-700 text-xs h-9 rounded-lg"
              disabled={!sbDeptName}
              onClick={() => {
                addSandboxDept.mutate({
                  name: sbDeptName,
                  description: sbDeptDesc,
                  managerId: sbDeptManagerId || undefined,
                  parentId: sbDeptParentId === "ROOT" ? undefined : sbDeptParentId || undefined
                })
              }}
            >
              Add Sandbox Department
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── 6. Add Sandbox Position Dialog ── */}
      <Dialog open={posOpen} onOpenChange={setPosOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">{t("workforce.scenarios.add_pos_btn")}</DialogTitle>
            <DialogDescription>Add a sandbox hiring vacancy to this restructuring scenario.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label className="text-xs">{t("workforce.scenarios.add_pos_title")}</Label>
              <Input
                value={sbPosTitle}
                onChange={(e) => setSbPosTitle(e.target.value)}
                placeholder="e.g. Senior AI Research Scientist"
                className="h-9 text-xs rounded-lg"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Sandbox Department</Label>
              <Select value={sbPosDeptId} onValueChange={setSbPosDeptId}>
                <SelectTrigger className="h-9 text-xs rounded-lg">
                  <SelectValue placeholder="Select sandbox department..." />
                </SelectTrigger>
                <SelectContent>
                  {selectedScenario?.departments?.map((d: any) => (
                    <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Prisma Role mapping</Label>
              <Select value={sbPosRoleId} onValueChange={setSbPosRoleId}>
                <SelectTrigger className="h-9 text-xs rounded-lg">
                  <SelectValue placeholder="Link live role profile..." />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((r: any) => (
                    <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t("workforce.scenarios.add_pos_salary")}</Label>
              <Input
                type="number"
                value={sbPosSalary}
                onChange={(e) => setSbPosSalary(e.target.value)}
                placeholder="e.g. 150000"
                className="h-9 text-xs rounded-lg"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t("workforce.scenarios.add_pos_count")}</Label>
              <Input
                type="number"
                value={sbPosCount}
                onChange={(e) => setSbPosCount(e.target.value)}
                placeholder="1"
                className="h-9 text-xs rounded-lg"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPosOpen(false)} className="text-xs h-9 rounded-lg">Cancel</Button>
            <Button
              className="bg-indigo-600 text-white hover:bg-indigo-700 text-xs h-9 rounded-lg"
              disabled={!sbPosTitle}
              onClick={() => {
                addSandboxPos.mutate({
                  title: sbPosTitle,
                  description: sbPosDesc,
                  departmentId: sbPosDeptId || undefined,
                  roleId: sbPosRoleId || undefined,
                  basicSalary: sbPosSalary ? Number(sbPosSalary) : undefined,
                  count: sbPosCount ? Number(sbPosCount) : undefined
                })
              }}
            >
              Add Sandbox Position
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── 7. Link Hired User Dialog ── */}
      <Dialog open={linkHireOpen} onOpenChange={setLinkHireOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Link Hired User</DialogTitle>
            <DialogDescription>Mark this headcount request as filled and link to their employee profile.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Select Hired Employee</Label>
              <Select value={hiredUserId} onValueChange={setHiredUserId}>
                <SelectTrigger className="h-9 text-xs rounded-lg">
                  <SelectValue placeholder="Select hired employee..." />
                </SelectTrigger>
                <SelectContent>
                  {employees.map((e: any) => (
                    <SelectItem key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.email})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLinkHireOpen(false)} className="text-xs h-9 rounded-lg">Cancel</Button>
            <Button
              className="bg-indigo-600 text-white hover:bg-indigo-700 text-xs h-9 rounded-lg"
              disabled={!hiredUserId}
              onClick={() => {
                linkHire.mutate({
                  id: selectedRequestId,
                  userId: hiredUserId
                })
              }}
            >
              Link Hire & Complete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── 8. Employee Skill Grading Dialog ── */}
      <Dialog open={employeeSkillOpen} onOpenChange={setEmployeeSkillOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Grade Employee Skill</DialogTitle>
            <DialogDescription>Assess and update employee skill levels to balance benchmark metrics.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Competency Skill</Label>
              <Select value={empSkillId} onValueChange={setEmpSkillId}>
                <SelectTrigger className="h-9 text-xs rounded-lg">
                  <SelectValue placeholder="Choose skill..." />
                </SelectTrigger>
                <SelectContent>
                  {skills.map((s: any) => (
                    <SelectItem key={s.id} value={s.id}>{s.name} ({s.category})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Competency Rating (1-5)</Label>
              <Select value={empSkillLevel} onValueChange={setEmpSkillLevel}>
                <SelectTrigger className="h-9 text-xs rounded-lg">
                  <SelectValue placeholder="Grade (1-5)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 - Novice / Learning</SelectItem>
                  <SelectItem value="2">2 - Beginner / Supervised</SelectItem>
                  <SelectItem value="3">3 - Intermediate / Autonomous</SelectItem>
                  <SelectItem value="4">4 - Advanced / Expert</SelectItem>
                  <SelectItem value="5">5 - Master / Consultant</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEmployeeSkillOpen(false)} className="text-xs h-9 rounded-lg">Cancel</Button>
            <Button
              className="bg-indigo-600 text-white hover:bg-indigo-700 text-xs h-9 rounded-lg"
              disabled={!empSkillId}
              onClick={() => {
                addEmployeeSkill.mutate({
                  skillId: empSkillId,
                  level: Number(empSkillLevel)
                })
              }}
            >
              Update Rating
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function WorkforcePage() {
  return (
    <ProtectedRoute requiredRole={["ADMIN", "HR", "MANAGER"]}>
      <ClientOnly>
        <div className="container mx-auto py-6 max-w-7xl">
          <WorkforceContent />
        </div>
      </ClientOnly>
    </ProtectedRoute>
  )
}
