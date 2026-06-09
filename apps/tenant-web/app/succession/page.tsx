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
import { TableSkeleton, CardGridSkeleton, ListSkeleton } from "@/components/ui/skeletons"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Progress } from "@/components/ui/progress"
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
  Award,
  Sparkles,
  Search,
  CheckSquare,
  Square,
  FileText,
  DollarSign,
  ChevronRight,
  TrendingDown,
  UserCheck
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
  Legend,
  Cell
} from "recharts"

const NINE_BOX_CELLS = [
  { key: "star", potential: "HIGH", performance: "HIGH", title: "succession.nineBox.grid.star", color: "bg-emerald-500/10 border-emerald-500 text-emerald-700 dark:text-emerald-400" },
  { key: "high_pot", potential: "HIGH", performance: "MEDIUM", title: "succession.nineBox.grid.high_pot", color: "bg-teal-500/10 border-teal-500 text-teal-700 dark:text-teal-400" },
  { key: "enigma", potential: "HIGH", performance: "LOW", title: "succession.nineBox.grid.enigma", color: "bg-amber-500/10 border-amber-500 text-amber-700 dark:text-amber-400" },
  { key: "high_perf", potential: "MEDIUM", performance: "HIGH", title: "succession.nineBox.grid.high_perf", color: "bg-teal-500/10 border-teal-500 text-teal-700 dark:text-teal-400" },
  { key: "key_player", potential: "MEDIUM", performance: "MEDIUM", title: "succession.nineBox.grid.key_player", color: "bg-blue-500/10 border-blue-500 text-blue-700 dark:text-blue-400" },
  { key: "dilemma", potential: "MEDIUM", performance: "LOW", title: "succession.nineBox.grid.dilemma", color: "bg-rose-500/10 border-rose-500 text-rose-700 dark:text-rose-400" },
  { key: "solid_perf", potential: "LOW", performance: "HIGH", title: "succession.nineBox.grid.solid_perf", color: "bg-amber-500/10 border-amber-500 text-amber-700 dark:text-amber-400" },
  { key: "effective", potential: "LOW", performance: "MEDIUM", title: "succession.nineBox.grid.effective", color: "bg-rose-500/10 border-rose-500 text-rose-700 dark:text-rose-400" },
  { key: "underperf", potential: "LOW", performance: "LOW", title: "succession.nineBox.grid.underperf", color: "bg-red-500/15 border-red-500 text-red-700 dark:text-red-400 font-semibold" }
]

function SuccessionContent() {
  const { t } = useTranslation()
  const user = useUser()
  const qc = useQueryClient()
  const isHr = user?.role === "HR" || user?.role === "ADMIN"
  const { data: employees = [] } = useEmployees({ limit: 400 })

  // Active sub-tab
  const [activeTab, setActiveTab] = useState("dashboard")

  // Form states
  const [positions, setPositions] = useState<any[]>([])
  
  // Add Candidate
  const [selectedPositionId, setSelectedPositionId] = useState("")
  const [selectedUserId, setSelectedUserId] = useState("")
  const [readiness, setReadiness] = useState("DEVELOPING")
  const [candidateNotes, setCandidateNotes] = useState("")

  // Edit Talent Profile (9-Box Grid Drawer)
  const [gradeUserOpen, setGradeUserOpen] = useState(false)
  const [gradeUserId, setGradeUserId] = useState("")
  const [gradePerf, setGradePerf] = useState("MEDIUM")
  const [gradePot, setGradePot] = useState("MEDIUM")
  const [gradeRisk, setGradeRisk] = useState("LOW")
  const [gradeLoss, setGradeLoss] = useState("LOW")
  const [gradeNotes, setGradeNotes] = useState("")

  // 9-Box Matrix Filter
  const [nineBoxFilterCell, setNineBoxFilterCell] = useState<string | null>(null)

  // Create Development Plan
  const [createPlanOpen, setCreatePlanOpen] = useState(false)
  const [planUserId, setPlanUserId] = useState("")
  const [planTargetRole, setPlanTargetRole] = useState("")
  const [planNotes, setPlanNotes] = useState("")
  const [planSteps, setPlanSteps] = useState<Array<{ title: string; description: string; targetDate: string }>>([
    { title: "", description: "", targetDate: "" }
  ])

  // Log Career Mobility Manual
  const [logMobilityOpen, setLogMobilityOpen] = useState(false)
  const [mobUserId, setMobUserId] = useState("")
  const [mobType, setMobType] = useState("PROMOTION")
  const [mobFromPos, setMobFromPos] = useState("")
  const [mobToPos, setMobToPos] = useState("")
  const [mobFromDept, setMobFromDept] = useState("")
  const [mobToDept, setMobToDept] = useState("")
  const [mobEffectiveDate, setMobEffectiveDate] = useState("")
  const [mobNotes, setMobNotes] = useState("")

  // Fetch Positions
  useEffect(() => {
    if (!isHr) return
    void apiClient.getPositions({ limit: 500, page: 1 }).then((r) => {
      if (r.success && Array.isArray(r.data)) setPositions(r.data as any[])
    })
  }, [isHr])

  // Queries
  const { data: candidates = [], isLoading: loadingCandidates } = useQuery({
    queryKey: ["succession-candidates"],
    queryFn: async () => {
      const r = await apiClient.listSuccessionCandidates()
      if (!r.success) throw new Error(r.message)
      return r.data || []
    },
    enabled: isHr
  })

  const { data: talentProfiles = [], isLoading: loadingTalent } = useQuery({
    queryKey: ["talent-profiles"],
    queryFn: async () => {
      const r = await apiClient.listTalentProfiles()
      if (!r.success) throw new Error(r.message)
      return r.data || []
    },
    enabled: isHr
  })

  const { data: devPlans = [], isLoading: loadingDevPlans } = useQuery({
    queryKey: ["development-plans"],
    queryFn: async () => {
      // HR/Admin views all, employee views their own (handled by backend)
      const r = await apiClient.listDevelopmentPlans(isHr ? undefined : user?.id)
      if (!r.success) throw new Error(r.message)
      return r.data || []
    }
  })

  const { data: mobilityLogs = [], isLoading: loadingMobility } = useQuery({
    queryKey: ["mobility-logs"],
    queryFn: async () => {
      const r = await apiClient.listMobilityLogs()
      if (!r.success) throw new Error(r.message)
      return r.data || []
    },
    enabled: isHr
  })

  const { data: roiData, isLoading: loadingRoi } = useQuery({
    queryKey: ["succession-roi"],
    queryFn: async () => {
      const r = await apiClient.getSuccessionRoi()
      if (!r.success) throw new Error(r.message)
      return r.data
    },
    enabled: isHr
  })

  // Mutations
  const addCandidate = useMutation({
    mutationFn: async () => {
      const r = await apiClient.createSuccessionCandidate({
        positionId: selectedPositionId,
        userId: selectedUserId,
        readiness,
        notes: candidateNotes.trim() || undefined
      })
      if (!r.success) throw new Error(r.message)
      return r.data
    },
    onSuccess: () => {
      toast.success(t("succession.toast.added"))
      setSelectedUserId("")
      setCandidateNotes("")
      void qc.invalidateQueries({ queryKey: ["succession-candidates"] })
      void qc.invalidateQueries({ queryKey: ["succession-roi"] })
    },
    onError: (e: Error) => toast.error(e.message)
  })

  const removeCandidate = useMutation({
    mutationFn: async (id: string) => {
      const r = await apiClient.deleteSuccessionCandidate(id)
      if (!r.success) throw new Error(r.message)
    },
    onSuccess: () => {
      toast.success(t("succession.toast.removed"))
      void qc.invalidateQueries({ queryKey: ["succession-candidates"] })
      void qc.invalidateQueries({ queryKey: ["succession-roi"] })
    },
    onError: (e: Error) => toast.error(e.message)
  })

  const updateCriticality = useMutation({
    mutationFn: async ({ id, critical }: { id: string; critical: boolean }) => {
      const r = await apiClient.togglePositionCriticality(id, critical)
      if (!r.success) throw new Error(r.message)
      return r.data
    },
    onSuccess: () => {
      toast.success("Position criticality updated")
      void qc.invalidateQueries({ queryKey: ["succession-roi"] })
      // Refresh local position list
      void apiClient.getPositions({ limit: 500, page: 1 }).then((r) => {
        if (r.success && Array.isArray(r.data)) setPositions(r.data as any[])
      })
    },
    onError: (e: Error) => toast.error(e.message)
  })

  const saveTalentProfile = useMutation({
    mutationFn: async () => {
      const r = await apiClient.upsertTalentProfile(gradeUserId, {
        performance: gradePerf,
        potential: gradePot,
        riskOfLeaving: gradeRisk,
        impactOfLoss: gradeLoss,
        notes: gradeNotes.trim() || undefined
      })
      if (!r.success) throw new Error(r.message)
      return r.data
    },
    onSuccess: () => {
      toast.success("Employee talent profile saved")
      setGradeUserOpen(false)
      void qc.invalidateQueries({ queryKey: ["talent-profiles"] })
      void qc.invalidateQueries({ queryKey: ["succession-roi"] })
    },
    onError: (e: Error) => toast.error(e.message)
  })

  const saveDevelopmentPlan = useMutation({
    mutationFn: async () => {
      const r = await apiClient.createDevelopmentPlan({
        userId: planUserId,
        targetRole: planTargetRole,
        notes: planNotes.trim() || undefined,
        steps: planSteps.filter((s) => !!s.title)
      })
      if (!r.success) throw new Error(r.message)
      return r.data
    },
    onSuccess: () => {
      toast.success("Personal development plan launched successfully")
      setCreatePlanOpen(false)
      setPlanUserId("")
      setPlanTargetRole("")
      setPlanNotes("")
      setPlanSteps([{ title: "", description: "", targetDate: "" }])
      void qc.invalidateQueries({ queryKey: ["development-plans"] })
    },
    onError: (e: Error) => toast.error(e.message)
  })

  const toggleStepCompleted = useMutation({
    mutationFn: async ({ planId, stepId, completed }: { planId: string; stepId: string; completed: boolean }) => {
      const r = await apiClient.updateDevelopmentStep(planId, stepId, completed ? "COMPLETED" : "PENDING")
      if (!r.success) throw new Error(r.message)
      return r.data
    },
    onSuccess: () => {
      toast.success("Development step updated")
      void qc.invalidateQueries({ queryKey: ["development-plans"] })
    },
    onError: (e: Error) => toast.error(e.message)
  })

  const saveMobilityEvent = useMutation({
    mutationFn: async () => {
      const r = await apiClient.logMobilityEvent({
        userId: mobUserId,
        type: mobType,
        fromPosition: mobFromPos.trim() || undefined,
        toPosition: mobToPos,
        fromDept: mobFromDept.trim() || undefined,
        toDept: mobToDept,
        effectiveDate: new Date(mobEffectiveDate).toISOString(),
        notes: mobNotes.trim() || undefined
      })
      if (!r.success) throw new Error(r.message)
      return r.data
    },
    onSuccess: () => {
      toast.success("Internal mobility event logged successfully")
      setLogMobilityOpen(false)
      setMobUserId("")
      setMobFromPos("")
      setMobToPos("")
      setMobFromDept("")
      setMobToDept("")
      setMobEffectiveDate("")
      setMobNotes("")
      void qc.invalidateQueries({ queryKey: ["mobility-logs"] })
    },
    onError: (e: Error) => toast.error(e.message)
  })

  // Open Talent profile editor
  const handleOpenTalentGrade = (empId: string) => {
    setGradeUserId(empId)
    const prof = talentProfiles.find((p) => p.userId === empId)
    setGradePerf(prof?.performance || "MEDIUM")
    setGradePot(prof?.potential || "MEDIUM")
    setGradeRisk(prof?.riskOfLeaving || "LOW")
    setGradeLoss(prof?.impactOfLoss || "LOW")
    setGradeNotes(prof?.notes || "")
    setGradeUserOpen(true)
  }

  // Question lists helpers
  const handleAddPlanStep = () => {
    setPlanSteps((prev) => [...prev, { title: "", description: "", targetDate: "" }])
  }

  const handleRemovePlanStep = (index: number) => {
    setPlanSteps((prev) => prev.filter((_, i) => i !== index))
  }

  const handleStepFieldChange = (index: number, field: string, value: string) => {
    setPlanSteps((prev) =>
      prev.map((s, i) => (i === index ? { ...s, [field]: value } : s))
    )
  }

  if (!isHr) {
    // Limited Employee Dashboard view
    return (
      <ProtectedRoute>
        <ClientOnly>
          <div className="flex flex-col space-y-6 p-6 max-w-7xl mx-auto w-full transition-all duration-300">
            <div className="flex items-center space-x-2 pb-4 border-b border-border">
              <Target className="h-7 w-7 text-indigo-500" />
              <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-indigo-500 to-purple-600 bg-clip-text text-transparent">
                My Leadership Path
              </h1>
            </div>

            <Tabs defaultValue="development" className="w-full">
              <TabsList className="mb-4">
                <TabsTrigger value="development">My Career Development Plan</TabsTrigger>
              </TabsList>

              <TabsContent value="development">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg font-bold flex items-center gap-2">
                      <Sparkles className="h-5 w-5 text-indigo-500 animate-pulse" />
                      Leadership Pathways
                    </CardTitle>
                    <CardDescription>
                      Check off your milestones to advance along your target leadership benchmark.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {loadingDevPlans ? (
                      <ListSkeleton rows={3} />
                    ) : devPlans.length === 0 ? (
                      <div className="text-center py-10 border border-dashed rounded-lg border-muted">
                        <Award className="h-8 w-8 text-muted-foreground/60 mx-auto mb-2" />
                        <p className="text-sm text-muted-foreground">
                          {t("succession.development.no_plans")}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-6">
                        {devPlans.map((plan: any) => (
                          <div key={plan.id} className="border border-border/80 rounded-xl p-5 bg-background/50 shadow-sm">
                            <div className="flex flex-wrap justify-between items-center mb-4 pb-3 border-b border-border/60">
                              <div>
                                <h4 className="font-bold text-base text-foreground">
                                  Preparing for: {plan.targetRole}
                                </h4>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  Launched: {new Date(plan.createdAt).toLocaleDateString()}
                                </p>
                              </div>
                              <Badge className={
                                plan.status === "COMPLETED" ? "bg-emerald-500/10 text-emerald-600" :
                                plan.status === "IN_PROGRESS" ? "bg-blue-500/10 text-blue-600" : "bg-slate-100 text-slate-600"
                              }>
                                {plan.status}
                              </Badge>
                            </div>
                            
                            {plan.notes && (
                              <p className="text-xs text-muted-foreground mb-4 bg-muted/30 p-2.5 rounded-lg border border-border/40">
                                Notes: {plan.notes}
                              </p>
                            )}

                            <div className="space-y-3">
                              {plan.steps && plan.steps.map((step: any) => {
                                const isCompleted = step.status === "COMPLETED"
                                return (
                                  <div key={step.id} className="flex items-start space-x-3 p-3 rounded-lg hover:bg-muted/30 transition-colors">
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-5 w-5 p-0 hover:bg-transparent"
                                      onClick={() => toggleStepCompleted.mutate({ planId: plan.id, stepId: step.id, completed: !isCompleted })}
                                    >
                                      {isCompleted ? (
                                        <CheckSquare className="h-5 w-5 text-emerald-500" />
                                      ) : (
                                        <Square className="h-5 w-5 text-muted-foreground" />
                                      )}
                                    </Button>
                                    <div className="space-y-0.5 flex-1">
                                      <p className={`text-sm font-semibold ${isCompleted ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                                        {step.title}
                                      </p>
                                      {step.description && (
                                        <p className="text-xs text-muted-foreground">{step.description}</p>
                                      )}
                                      {step.targetDate && (
                                        <p className="text-[10px] text-muted-foreground/80 mt-1 flex items-center gap-1">
                                          <Clock className="h-3 w-3" /> Target Completion: {new Date(step.targetDate).toLocaleDateString()}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </ClientOnly>
      </ProtectedRoute>
    )
  }

  // ROI Math aggregations
  const criticalCount = roiData?.summary.criticalPositions || 0
  const uncoveredCount = roiData?.summary.uncoveredPositions || 0
  const benchStrengthPct = roiData?.summary.benchStrengthPercent || 0
  const hipoCount = roiData?.summary.highPotentialsCount || 0
  const riskCount = roiData?.summary.successorsAtRiskCount || 0

  return (
    <div className="flex flex-col space-y-6 p-6 max-w-7xl mx-auto w-full transition-all duration-300">
      
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-4 md:space-y-0 pb-4 border-b border-border">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <Target className="h-7 w-7 text-indigo-600 dark:text-indigo-400" />
            <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-indigo-500 via-purple-600 to-pink-500 bg-clip-text text-transparent">
              {t("succession.title", "Succession & Talent Management")}
            </h1>
          </div>
          <p className="text-muted-foreground text-sm max-w-xl">
            {t("succession.subtitle", "Map leadership pipelines, grade high-potential employees in the 9-Box grid, and monitor career mobility.")}
          </p>
        </div>
      </div>

      <Tabs defaultValue="dashboard" value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid grid-cols-2 md:grid-cols-5 w-full bg-muted/60 p-1 rounded-xl border border-border/40">
          <TabsTrigger value="dashboard" className="rounded-lg text-xs py-1.5 font-medium transition-all">{t("succession.tabs.dashboard", "Dashboard")}</TabsTrigger>
          <TabsTrigger value="pipeline" className="rounded-lg text-xs py-1.5 font-medium transition-all">{t("succession.tabs.pipeline", "Pipeline")}</TabsTrigger>
          <TabsTrigger value="ninebox" className="rounded-lg text-xs py-1.5 font-medium transition-all">{t("succession.tabs.nineBox", "9-Box Grid")}</TabsTrigger>
          <TabsTrigger value="development" className="rounded-lg text-xs py-1.5 font-medium transition-all">{t("succession.tabs.development", "Dev Plans")}</TabsTrigger>
          <TabsTrigger value="mobility" className="rounded-lg text-xs py-1.5 font-medium transition-all">{t("succession.tabs.mobility", "Career Ledger")}</TabsTrigger>
        </TabsList>

        {/* ── 1. EXECUTIVE DASHBOARD ───────────────────────────────────────── */}
        <TabsContent value="dashboard" className="space-y-6 mt-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="shadow-sm border-border/60">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground font-semibold uppercase">{t("succession.dashboard.bench_strength", "Bench Strength")}</p>
                  <p className="text-2xl font-black text-foreground">{benchStrengthPct}%</p>
                </div>
                <div className="bg-emerald-100 dark:bg-emerald-950 p-2.5 rounded-lg text-emerald-600 dark:text-emerald-400">
                  <UserCheck className="h-6 w-6" />
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-sm border-border/60">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground font-semibold uppercase">{t("succession.dashboard.uncovered", "Uncovered Positions")}</p>
                  <p className="text-2xl font-black text-foreground">{uncoveredCount}</p>
                </div>
                <div className="bg-red-100 dark:bg-red-950 p-2.5 rounded-lg text-red-600 dark:text-red-400">
                  <ShieldAlert className="h-6 w-6" />
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-sm border-border/60">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground font-semibold uppercase">{t("succession.dashboard.high_potentials", "High Potentials")}</p>
                  <p className="text-2xl font-black text-foreground">{hipoCount}</p>
                </div>
                <div className="bg-purple-100 dark:bg-purple-950 p-2.5 rounded-lg text-purple-600 dark:text-purple-400">
                  <Award className="h-6 w-6" />
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-sm border-border/60">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground font-semibold uppercase">{t("succession.dashboard.at_risk", "Successors At Risk")}</p>
                  <p className="text-2xl font-black text-foreground">{riskCount}</p>
                </div>
                <div className="bg-amber-100 dark:bg-amber-950 p-2.5 rounded-lg text-amber-600 dark:text-amber-400">
                  <TrendingDown className="h-6 w-6" />
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* ROI Cost savings forecast chart */}
            <Card className="lg:col-span-2 shadow-md border-border/60">
              <CardHeader>
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <DollarSign className="h-5 w-5 text-indigo-500" />
                  {t("succession.dashboard.roi_savings", "Projected Succession ROI")}
                </CardTitle>
                <CardDescription>
                  Savings calculated based on executive candidate replacement costs ($100k) offset by leadership pipeline continuity.
                </CardDescription>
              </CardHeader>
              <CardContent className="h-80">
                {loadingRoi ? (
                  <CardGridSkeleton count={1} />
                ) : !roiData ? (
                  <div className="text-center py-20 text-sm text-muted-foreground">No ROI metrics available yet.</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={[
                        { name: t("succession.dashboard.savings"), Amount: roiData.financials.projectedSavings },
                        { name: t("succession.dashboard.investment"), Amount: roiData.financials.investment },
                        { name: t("succession.dashboard.net_return"), Amount: roiData.financials.netReturn }
                      ]}
                      margin={{ top: 20, right: 30, left: 10, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="name" stroke="#888888" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis stroke="#888888" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(val) => `$${val}`} />
                      <RechartsTooltip formatter={(val) => [`$${val}`, "Amount"]} contentStyle={{ borderRadius: "8px", border: "1px solid #e2e8f0" }} />
                      <Bar dataKey="Amount" radius={[6, 6, 0, 0]} barSize={45}>
                        {
                          [0, 1, 2].map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={index === 1 ? "#ef4444" : index === 2 ? "#10b981" : "#6366f1"} />
                          ))
                        }
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            {/* Quick Summary list */}
            <Card className="shadow-md border-border/60">
              <CardHeader>
                <CardTitle className="text-base font-bold">Talent Quality Overview</CardTitle>
                <CardDescription>Key bench strength observations.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between border-b pb-2 text-xs">
                  <span className="text-muted-foreground">Critical Positions Defined:</span>
                  <span className="font-semibold">{criticalCount}</span>
                </div>
                <div className="flex items-center justify-between border-b pb-2 text-xs">
                  <span className="text-muted-foreground">Unprotected Leadership Slots:</span>
                  <span className="font-semibold text-rose-500">{uncoveredCount}</span>
                </div>
                <div className="flex items-center justify-between border-b pb-2 text-xs">
                  <span className="text-muted-foreground">High-potential Stars:</span>
                  <span className="font-semibold text-indigo-500">{hipoCount}</span>
                </div>
                <div className="flex items-center justify-between border-b pb-2 text-xs">
                  <span className="text-muted-foreground">Total Successor Candidates:</span>
                  <span className="font-semibold">{candidates.length}</span>
                </div>

                <Alert className="mt-4 bg-indigo-500/10 border-indigo-200">
                  <Award className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  <AlertTitle className="text-xs font-bold">Turnover Impact Info</AlertTitle>
                  <AlertDescription className="text-[11px] text-muted-foreground leading-relaxed mt-1">
                    An active, structured development pathway reduces executive flight risks by 35% and maintains leadership quality.
                  </AlertDescription>
                </Alert>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ── 2. LEADERSHIP PIPELINE (BENCH STRENGTH) ──────────────────────── */}
        <TabsContent value="pipeline" className="space-y-6 mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Pipeline list */}
            <div className="lg:col-span-2 space-y-4">
              <Card className="shadow-md border-border/60">
                <CardHeader>
                  <CardTitle className="text-lg font-bold flex items-center gap-2">
                    <Layers className="h-5 w-5 text-indigo-500" />
                    {t("succession.pipeline.candidates")}
                  </CardTitle>
                  <CardDescription>Critical positions and successor paths.</CardDescription>
                </CardHeader>
                <CardContent>
                  {loadingCandidates ? (
                    <TableSkeleton rows={3} />
                  ) : positions.length === 0 ? (
                    <div className="text-center py-10 text-muted-foreground text-sm">No positions found.</div>
                  ) : (
                    <div className="space-y-4">
                      {positions.map((pos) => {
                        const positionCandidates = candidates.filter((c) => c.positionId === pos.id)
                        const hasCandidates = positionCandidates.length > 0
                        
                        return (
                          <div key={pos.id} className="border border-border/60 p-4 rounded-xl bg-background/50 hover:bg-background/80 transition-all shadow-sm">
                            <div className="flex justify-between items-center pb-2 mb-3 border-b border-border/60">
                              <div>
                                <h4 className="font-bold text-sm text-foreground flex items-center gap-2">
                                  {pos.title}
                                  {pos.isCritical && (
                                    <Badge className="bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 text-[10px] py-0 border-rose-200">
                                      {t("succession.pipeline.critical_tag")}
                                    </Badge>
                                  )}
                                </h4>
                                <p className="text-[11px] text-muted-foreground">
                                  Department: {pos.department?.name || "N/A"}
                                </p>
                              </div>
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-xs h-7 py-0 px-2.5 rounded-md"
                                onClick={() => updateCriticality.mutate({ id: pos.id, critical: !pos.isCritical })}
                              >
                                {pos.isCritical ? t("succession.pipeline.make_standard") : t("succession.pipeline.make_critical")}
                              </Button>
                            </div>

                            {hasCandidates ? (
                              <div className="space-y-2 mt-2">
                                {positionCandidates.map((cand) => {
                                  const readinessLabels: Record<string, string> = {
                                    READY_NOW: "Ready Now",
                                    READY_WITHIN_1_YEAR: "Ready within 1 year",
                                    READY_WITHIN_2_YEARS: "Ready within 2 years",
                                    DEVELOPING: "Developing"
                                  }
                                  return (
                                    <div key={cand.id} className="flex justify-between items-center text-xs p-2 rounded bg-background border border-border/40">
                                      <div>
                                        <span className="font-semibold text-foreground">
                                          {cand.user?.firstName} {cand.user?.lastName}
                                        </span>
                                        <span className="text-muted-foreground ml-2">• Readiness:</span>
                                        <Badge variant="outline" className="text-[10px] py-0 font-medium text-indigo-500 ml-1 border-indigo-200/60 bg-indigo-500/5">
                                          {readinessLabels[cand.readiness] || cand.readiness}
                                        </Badge>
                                      </div>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-6 w-6 p-0 text-rose-500 rounded hover:bg-rose-500/10"
                                        onClick={() => removeCandidate.mutate(cand.id)}
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </Button>
                                    </div>
                                  )
                                })}
                              </div>
                            ) : (
                              <p className="text-xs text-rose-500 italic flex items-center gap-1.5 mt-2">
                                <ShieldAlert className="h-3.5 w-3.5" />
                                {t("succession.pipeline.no_candidates")}
                              </p>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Add candidate form */}
            <Card className="shadow-md border-border/60 h-fit">
              <CardHeader>
                <CardTitle className="text-base font-bold">{t("succession.pipeline.add_candidate")}</CardTitle>
                <CardDescription>Nominate a high potential employee to succeed a key role.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("succession.pipeline.position")}</Label>
                  <Select value={selectedPositionId} onValueChange={setSelectedPositionId}>
                    <SelectTrigger className="h-9 text-xs rounded-lg">
                      <SelectValue placeholder={t("succession.pipeline.choose_position")} />
                    </SelectTrigger>
                    <SelectContent>
                      {positions.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.title} {p.department?.name ? `(${p.department.name})` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">{t("succession.pipeline.readiness")}</Label>
                  <Select value={readiness} onValueChange={setReadiness}>
                    <SelectTrigger className="h-9 text-xs rounded-lg">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="READY_NOW">Ready Now</SelectItem>
                      <SelectItem value="READY_WITHIN_1_YEAR">Ready within 1 year</SelectItem>
                      <SelectItem value="READY_WITHIN_2_YEARS">Ready within 2 years</SelectItem>
                      <SelectItem value="DEVELOPING">Developing</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">{t("succession.pipeline.add_candidate")}</Label>
                  <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                    <SelectTrigger className="h-9 text-xs rounded-lg">
                      <SelectValue placeholder={t("succession.pipeline.choose_employee")} />
                    </SelectTrigger>
                    <SelectContent>
                      {employees.map((e: any) => (
                        <SelectItem key={e.id} value={e.id}>
                          {e.firstName} {e.lastName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">{t("succession.pipeline.optional_context")}</Label>
                  <Textarea
                    placeholder={t("succession.pipeline.optional_context")}
                    value={candidateNotes}
                    onChange={(e) => setCandidateNotes(e.target.value)}
                    rows={2}
                    className="text-xs rounded-lg"
                  />
                </div>

                <Button
                  className="w-full text-xs font-semibold py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700"
                  disabled={!selectedPositionId || !selectedUserId || addCandidate.isPending}
                  onClick={() => addCandidate.mutate()}
                >
                  {t("succession.pipeline.save_candidate")}
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ── 3. 9-BOX TALENT MATRIX ───────────────────────────────────────── */}
        <TabsContent value="ninebox" className="space-y-6 mt-4">
          <Card className="shadow-md border-border/60">
            <CardHeader>
              <CardTitle className="text-lg font-bold flex items-center gap-2">
                <Layers className="h-5 w-5 text-indigo-500" />
                {t("succession.tabs.nineBox")}
              </CardTitle>
              <CardDescription>
                Categorize employees by evaluating their Potential (Y-Axis) and Performance (X-Axis). Click on a grid cell to filter employees.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingTalent ? (
                <CardGridSkeleton count={3} />
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                  
                  {/* Grid cell matrix */}
                  <div className="lg:col-span-3">
                    <div className="grid grid-cols-3 gap-2 border-2 border-border/60 p-2.5 rounded-2xl bg-muted/40">
                      
                      {/* Standard Grid mapping */}
                      {NINE_BOX_CELLS.map((cell) => {
                        const cellEmployees = talentProfiles.filter(
                          (p) => p.potential === cell.potential && p.performance === cell.performance
                        )
                        const isSelected = nineBoxFilterCell === cell.key

                        return (
                          <div
                            key={cell.key}
                            className={`border-2 rounded-xl p-3 min-h-36 flex flex-col justify-between cursor-pointer transition-all duration-200 shadow-sm relative group hover:scale-[1.01] ${cell.color} ${isSelected ? 'ring-2 ring-primary ring-offset-2' : 'border-border/60 bg-background/60 hover:bg-background/90'}`}
                            onClick={() => setNineBoxFilterCell(isSelected ? null : cell.key)}
                          >
                            <span className="text-[10px] font-bold uppercase tracking-wider block opacity-85">
                              {t(cell.title)}
                            </span>
                            <div className="flex flex-wrap gap-1 mt-2 mb-auto max-h-20 overflow-y-auto">
                              {cellEmployees.map((prof: any) => (
                                <Badge key={prof.id} variant="secondary" className="text-[9px] px-1 py-0 border">
                                  {prof.user?.firstName} {prof.user?.lastName}
                                </Badge>
                              ))}
                            </div>
                            <span className="text-right text-xs font-black opacity-80 mt-2 block">
                              {cellEmployees.length} {cellEmployees.length === 1 ? 'employee' : 'employees'}
                            </span>
                          </div>
                        )
                      })}
                      
                    </div>
                  </div>

                  {/* List of employees + grading selector side drawer */}
                  <div className="space-y-4">
                    <Card className="shadow-sm border-border/60">
                      <CardHeader className="p-4 border-b">
                        <CardTitle className="text-sm font-bold">Talent List</CardTitle>
                      </CardHeader>
                      <CardContent className="p-2.5 max-h-96 overflow-y-auto space-y-2">
                        {employees.map((emp: any) => {
                          const prof = talentProfiles.find((p) => p.userId === emp.id)
                          return (
                            <div key={emp.id} className="flex justify-between items-center p-2 rounded-lg border hover:bg-muted/30 text-xs">
                              <div>
                                <p className="font-semibold">{emp.firstName} {emp.lastName}</p>
                                <p className="text-[10px] text-muted-foreground">
                                  Grid: {prof ? `${prof.potential}/${prof.performance}` : "Unevaluated"}
                                </p>
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-[10px] h-7 rounded px-2"
                                onClick={() => handleOpenTalentGrade(emp.id)}
                              >
                                Grade
                              </Button>
                            </div>
                          )
                        })}
                      </CardContent>
                    </Card>
                  </div>
                  
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── 4. DEVELOPMENT PLANS ─────────────────────────────────────────── */}
        <TabsContent value="development" className="space-y-6 mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Plans List */}
            <div className="lg:col-span-2 space-y-4">
              <Card className="shadow-md border-border/60">
                <CardHeader>
                  <CardTitle className="text-lg font-bold flex items-center gap-2">
                    <Target className="h-5 w-5 text-indigo-500" />
                    Development Timelines
                  </CardTitle>
                  <CardDescription>Structured goals to support career paths.</CardDescription>
                </CardHeader>
                <CardContent>
                  {loadingDevPlans ? (
                    <ListSkeleton rows={3} />
                  ) : devPlans.length === 0 ? (
                    <div className="text-center py-10 border border-dashed rounded-lg border-muted">
                      <p className="text-sm text-muted-foreground">No active plans found.</p>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {devPlans.map((plan: any) => (
                        <div key={plan.id} className="border border-border/60 rounded-xl p-5 bg-background/30 shadow-sm relative">
                          <div className="flex justify-between items-start pb-3 mb-4 border-b border-border/60">
                            <div>
                              <h4 className="font-bold text-sm text-foreground">
                                {plan.user?.firstName} {plan.user?.lastName}
                              </h4>
                              <p className="text-[11px] text-muted-foreground">
                                Target Leadership Role: <span className="font-bold text-primary">{plan.targetRole}</span>
                              </p>
                            </div>
                            <Badge className={
                              plan.status === "COMPLETED" ? "bg-emerald-500/10 text-emerald-600" :
                              plan.status === "IN_PROGRESS" ? "bg-blue-500/10 text-blue-600" : "bg-slate-100 text-slate-600"
                            }>
                              {plan.status}
                            </Badge>
                          </div>

                          <div className="space-y-2">
                            {plan.steps && plan.steps.map((step: any) => {
                              const isCompleted = step.status === "COMPLETED"
                              return (
                                <div key={step.id} className="flex items-start space-x-2 text-xs p-2 hover:bg-muted/40 rounded-lg">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-4 w-4 p-0 hover:bg-transparent"
                                    onClick={() => toggleStepCompleted.mutate({ planId: plan.id, stepId: step.id, completed: !isCompleted })}
                                  >
                                    {isCompleted ? (
                                      <CheckSquare className="h-4 w-4 text-emerald-500" />
                                    ) : (
                                      <Square className="h-4 w-4 text-muted-foreground" />
                                    )}
                                  </Button>
                                  <div className="flex-1 space-y-0.5">
                                    <p className={`font-semibold ${isCompleted ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                                      {step.title}
                                    </p>
                                    {step.description && <p className="text-[10px] text-muted-foreground">{step.description}</p>}
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Create Plan Launcher */}
            <Card className="shadow-md border-border/60 h-fit">
              <CardHeader>
                <CardTitle className="text-base font-bold">{t("succession.development.create_plan")}</CardTitle>
                <CardDescription>Design leadership development timelines.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">Employee</Label>
                  <Select value={planUserId} onValueChange={setPlanUserId}>
                    <SelectTrigger className="h-9 text-xs rounded-lg">
                      <SelectValue placeholder="Select candidate..." />
                    </SelectTrigger>
                    <SelectContent>
                      {employees.map((e: any) => (
                        <SelectItem key={e.id} value={e.id}>
                          {e.firstName} {e.lastName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">{t("succession.development.target_role")}</Label>
                  <Input
                    placeholder="e.g. CTO, VP Operations"
                    value={planTargetRole}
                    onChange={(e) => setPlanTargetRole(e.target.value)}
                    className="h-9 text-xs rounded-lg"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Development Tasks</Label>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {planSteps.map((step, idx) => (
                      <div key={idx} className="border border-border/60 p-2.5 rounded-lg space-y-1.5 bg-muted/40 relative">
                        <Input
                          placeholder="Task title..."
                          value={step.title}
                          onChange={(e) => handleStepFieldChange(idx, "title", e.target.value)}
                          className="h-8 text-xs rounded-md"
                        />
                        <Input
                          placeholder="Short description..."
                          value={step.description}
                          onChange={(e) => handleStepFieldChange(idx, "description", e.target.value)}
                          className="h-8 text-xs rounded-md"
                        />
                        <Input
                          type="date"
                          value={step.targetDate}
                          onChange={(e) => handleStepFieldChange(idx, "targetDate", e.target.value)}
                          className="h-8 text-xs rounded-md"
                        />
                        {planSteps.length > 1 && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="absolute top-1 right-1 h-5 w-5 p-0 text-rose-500 rounded"
                            onClick={() => handleRemovePlanStep(idx)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleAddPlanStep}
                    className="text-xs mt-2 w-full border-dashed"
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" /> Add Task
                  </Button>
                </div>

                <Button
                  className="w-full text-xs font-semibold py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700"
                  disabled={!planUserId || !planTargetRole || saveDevelopmentPlan.isPending}
                  onClick={() => saveDevelopmentPlan.mutate()}
                >
                  {saveDevelopmentPlan.isPending ? "Launching..." : t("succession.development.save_plan")}
                </Button>
              </CardContent>
            </Card>

          </div>
        </TabsContent>

        {/* ── 5. INTERNAL MOBILITY LEDGER ──────────────────────────────────── */}
        <TabsContent value="mobility" className="space-y-6 mt-4">
          <Card className="shadow-md border-border/60">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg font-bold flex items-center gap-2">
                  <ArrowRightLeft className="h-5 w-5 text-indigo-500" />
                  {t("succession.mobility.title", "Career Mobility Ledger")}
                </CardTitle>
                <CardDescription>
                  Tracks promotions, role transfers, and department reassignments. Mobility events are logged automatically upon position modifications.
                </CardDescription>
              </div>
              <Button
                onClick={() => setLogMobilityOpen(true)}
                size="sm"
                className="rounded-lg text-xs h-8 gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                {t("succession.mobility.log_event")}
              </Button>
            </CardHeader>
            <CardContent>
              {loadingMobility ? (
                <TableSkeleton rows={4} />
              ) : mobilityLogs.length === 0 ? (
                <div className="text-center py-10 border border-dashed rounded-lg border-muted">
                  <p className="text-sm text-muted-foreground">{t("succession.mobility.no_records")}</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>{t("succession.mobility.type")}</TableHead>
                      <TableHead>Role Transition</TableHead>
                      <TableHead>Department Transition</TableHead>
                      <TableHead>{t("succession.mobility.effective")}</TableHead>
                      <TableHead>Notes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {mobilityLogs.map((log: any) => (
                      <TableRow key={log.id}>
                        <TableCell className="font-semibold text-xs">
                          {log.user?.firstName} {log.user?.lastName}
                        </TableCell>
                        <TableCell>
                          <Badge className={
                            log.type === "PROMOTION" ? "bg-emerald-500/10 text-emerald-600" :
                            log.type === "TRANSFER" ? "bg-blue-500/10 text-blue-600" : "bg-slate-100 text-slate-600"
                          }>
                            {log.type}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs">
                          {log.fromPosition || "N/A"} <ChevronRight className="inline h-3 w-3 mx-1 text-muted-foreground" /> {log.toPosition}
                        </TableCell>
                        <TableCell className="text-xs">
                          {log.fromDept || "N/A"} <ChevronRight className="inline h-3 w-3 mx-1 text-muted-foreground" /> {log.toDept}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {new Date(log.effectiveDate).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                          {log.notes || "Auto-logged change"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

      </Tabs>

      {/* ── DIALOGS ───────────────────────────────────────────────────────────── */}

      {/* Grade / Assess Talent profile Dialog */}
      <Dialog open={gradeUserOpen} onOpenChange={setGradeUserOpen}>
        <DialogContent className="max-w-md rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              {t("succession.nineBox.assessment")}
            </DialogTitle>
            <DialogDescription>Assess parameters to populate the 9-box grid and risk indices.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-3">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">{t("succession.nineBox.performance")}</Label>
                <Select value={gradePerf} onValueChange={setGradePerf}>
                  <SelectTrigger className="h-9 text-xs rounded-lg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LOW">Low</SelectItem>
                    <SelectItem value="MEDIUM">Medium</SelectItem>
                    <SelectItem value="HIGH">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">{t("succession.nineBox.potential")}</Label>
                <Select value={gradePot} onValueChange={setGradePot}>
                  <SelectTrigger className="h-9 text-xs rounded-lg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LOW">Low</SelectItem>
                    <SelectItem value="MEDIUM">Medium</SelectItem>
                    <SelectItem value="HIGH">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">{t("succession.nineBox.riskOfLeaving")}</Label>
                <Select value={gradeRisk} onValueChange={setGradeRisk}>
                  <SelectTrigger className="h-9 text-xs rounded-lg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LOW">Low</SelectItem>
                    <SelectItem value="MEDIUM">Medium</SelectItem>
                    <SelectItem value="HIGH">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">{t("succession.nineBox.impactOfLoss")}</Label>
                <Select value={gradeLoss} onValueChange={setGradeLoss}>
                  <SelectTrigger className="h-9 text-xs rounded-lg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LOW">Low</SelectItem>
                    <SelectItem value="MEDIUM">Medium</SelectItem>
                    <SelectItem value="HIGH">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">{t("succession.nineBox.notes")}</Label>
              <Textarea
                placeholder="Assessment remarks..."
                value={gradeNotes}
                onChange={(e) => setGradeNotes(e.target.value)}
                rows={2}
                className="text-xs rounded-lg"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGradeUserOpen(false)} className="rounded-lg h-9 text-xs">
              Cancel
            </Button>
            <Button onClick={() => saveTalentProfile.mutate()} className="rounded-lg h-9 text-xs bg-indigo-600 text-white">
              {t("succession.nineBox.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manual Career Mobility Event Dialog */}
      <Dialog open={logMobilityOpen} onOpenChange={setLogMobilityOpen}>
        <DialogContent className="max-w-md rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              {t("succession.mobility.log_event")}
            </DialogTitle>
            <DialogDescription>Record a promotion, transfer, or structural move.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-3">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Employee</Label>
                <Select value={mobUserId} onValueChange={setMobUserId}>
                  <SelectTrigger className="h-9 text-xs rounded-lg">
                    <SelectValue placeholder="Choose employee..." />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map((e: any) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.firstName} {e.lastName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t("succession.mobility.type")}</Label>
                <Select value={mobType} onValueChange={setMobType}>
                  <SelectTrigger className="h-9 text-xs rounded-lg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PROMOTION">Promotion</SelectItem>
                    <SelectItem value="TRANSFER">Lateral Transfer</SelectItem>
                    <SelectItem value="NEW_HIRE">New Hire</SelectItem>
                    <SelectItem value="DEMOTION">Demotion</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">{t("succession.mobility.from_pos")}</Label>
                <Input placeholder="Previous title..." value={mobFromPos} onChange={(e) => setMobFromPos(e.target.value)} className="h-9 text-xs rounded-lg" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t("succession.mobility.to_pos")}</Label>
                <Input placeholder="New title..." value={mobToPos} onChange={(e) => setMobToPos(e.target.value)} className="h-9 text-xs rounded-lg" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">{t("succession.mobility.from_dept")}</Label>
                <Input placeholder="Previous dept..." value={mobFromDept} onChange={(e) => setMobFromDept(e.target.value)} className="h-9 text-xs rounded-lg" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t("succession.mobility.to_dept")}</Label>
                <Input placeholder="New dept..." value={mobToDept} onChange={(e) => setMobToDept(e.target.value)} className="h-9 text-xs rounded-lg" />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">{t("succession.mobility.effective")}</Label>
              <Input type="date" value={mobEffectiveDate} onChange={(e) => setMobEffectiveDate(e.target.value)} className="h-9 text-xs rounded-lg" />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Notes</Label>
              <Textarea placeholder="Context notes..." value={mobNotes} onChange={(e) => setMobNotes(e.target.value)} rows={2} className="text-xs rounded-lg" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLogMobilityOpen(false)} className="rounded-lg h-9 text-xs">
              Cancel
            </Button>
            <Button onClick={() => saveMobilityEvent.mutate()} className="rounded-lg h-9 text-xs bg-indigo-600 text-white">
              Log Event
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  )
}

export default function SuccessionPage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <SuccessionContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
