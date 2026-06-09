"use client"

import { useState, useEffect, useCallback } from "react"
import { useTranslation } from "react-i18next"
import { apiClient } from "@/lib/api"
import { useUser } from "@/lib/stores/auth-store"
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
  Heart,
  Plus,
  Trophy,
  Activity,
  Flame,
  Droplet,
  Moon,
  Clock,
  Compass,
  CheckCircle,
  HelpCircle,
  TrendingUp,
  Award,
  Users,
  DollarSign,
  Calendar,
  ChevronRight,
  Shield,
  BookOpen,
  Send,
  Trash2,
  FileText
} from "lucide-react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  LineChart,
  Line,
} from "recharts"

// ── Simple Markdown Parser for guidelines ──────────────────────────────────────
function MarkdownRenderer({ content }: { content: string }) {
  if (!content) return null
  const lines = content.split("\n")
  return (
    <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
      {lines.map((line, idx) => {
        if (line.startsWith("# ")) {
          return <h1 key={idx} className="text-xl font-bold text-foreground mt-4">{line.slice(2)}</h1>
        }
        if (line.startsWith("## ")) {
          return <h2 key={idx} className="text-lg font-semibold text-foreground mt-3">{line.slice(3)}</h2>
        }
        if (line.startsWith("### ")) {
          return <h3 key={idx} className="text-base font-medium text-foreground mt-2">{line.slice(4)}</h3>
        }
        if (line.startsWith("- ")) {
          return (
            <ul key={idx} className="list-disc pl-5 space-y-1">
              <li>{line.slice(2)}</li>
            </ul>
          )
        }
        if (line.trim() === "") {
          return <div key={idx} className="h-2" />
        }
        return <p key={idx}>{line}</p>
      })}
    </div>
  )
}

function WellnessContent() {
  const { t } = useTranslation()
  const user = useUser()
  const isHrAdmin = user?.role === "ADMIN" || user?.role === "HR"

  // Active Tab
  const [activeMainTab, setActiveMainTab] = useState("employee")

  // Lists & Loading State
  const [programs, setPrograms] = useState<any[]>([])
  const [challenges, setChallenges] = useState<any[]>([])
  const [goals, setGoals] = useState<any[]>([])
  const [surveys, setSurveys] = useState<any[]>([])
  const [roiData, setRoiData] = useState<any>(null)
  
  const [loadingPrograms, setLoadingPrograms] = useState(false)
  const [loadingChallenges, setLoadingChallenges] = useState(false)
  const [loadingGoals, setLoadingGoals] = useState(false)
  const [loadingSurveys, setLoadingSurveys] = useState(false)
  const [loadingRoi, setLoadingRoi] = useState(false)

  // Dialog / Form States
  const [createGoalOpen, setCreateGoalOpen] = useState(false)
  const [logProgressOpen, setLogProgressOpen] = useState(false)
  const [leaderboardOpen, setLeaderboardOpen] = useState(false)
  const [takeSurveyOpen, setTakeSurveyOpen] = useState(false)
  
  const [selectedChallenge, setSelectedChallenge] = useState<any>(null)
  const [leaderboard, setLeaderboard] = useState<any[]>([])
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false)

  // Log Progress Drawer state
  const [progressLogVal, setProgressLogVal] = useState<number>(0)
  const [submittingProgress, setSubmittingProgress] = useState(false)

  // Personal Goal Form states
  const [newGoalTitle, setNewGoalTitle] = useState("")
  const [newGoalType, setNewGoalType] = useState("STEPS")
  const [newGoalTarget, setNewGoalTarget] = useState(10000)
  const [newGoalUnit, setNewGoalUnit] = useState("steps")
  const [newGoalStart, setNewGoalStart] = useState(new Date().toISOString().split("T")[0])
  const [newGoalEnd, setNewGoalEnd] = useState("")

  // Survey responses form
  const [selectedSurvey, setSelectedSurvey] = useState<any>(null)
  const [surveyAnswers, setSurveyAnswers] = useState<Record<string, any>>({})
  const [submittingSurvey, setSubmittingSurvey] = useState(false)

  // HR Specific Creation Dialogs
  const [createProgramOpen, setCreateProgramOpen] = useState(false)
  const [newProgTitle, setNewProgTitle] = useState("")
  const [newProgDesc, setNewProgDesc] = useState("")
  const [newProgCategory, setNewProgCategory] = useState("PHYSICAL")
  const [newProgStart, setNewProgStart] = useState("")
  const [newProgEnd, setNewProgEnd] = useState("")
  const [newProgGuidelines, setNewProgGuidelines] = useState(
    "# EAP & Wellness Guidelines\n\nThis wellness program provides mental and physical support resources.\n\n- Call the EAP 24/7 hotline at: 1-800-555-WELL\n- Visit Headspace premium portal using your company coupon code.\n- Log your activities daily to earn points!"
  )

  const [createChallengeOpen, setCreateChallengeOpen] = useState(false)
  const [newChalProgId, setNewChalProgId] = useState("")
  const [newChalTitle, setNewChalTitle] = useState("")
  const [newChalDesc, setNewChalDesc] = useState("")
  const [newChalType, setNewChalType] = useState("STEPS")
  const [newChalTarget, setNewChalTarget] = useState(10000)
  const [newChalUnit, setNewChalUnit] = useState("steps")
  const [newChalStart, setNewChalStart] = useState("")
  const [newChalEnd, setNewChalEnd] = useState("")
  const [newChalPoints, setNewChalPoints] = useState(100)

  const [createSurveyOpen, setCreateSurveyOpen] = useState(false)
  const [newSurvTitle, setNewSurvTitle] = useState("")
  const [newSurvDesc, setNewSurvDesc] = useState("")
  const [newSurvIsAnon, setNewSurvIsAnon] = useState(true)
  const [newSurvCloses, setNewSurvCloses] = useState("")
  const [newSurvQuestions, setNewSurvQuestions] = useState<any[]>([
    { id: "q1", type: "RATING", question: "How would you rate your overall stress level this week?" },
    { id: "q2", type: "TEXT", question: "What wellness support or training would you like HR to organize next?" }
  ])

  // Custom question builder state
  const [tempQuestText, setTempQuestText] = useState("")
  const [tempQuestType, setTempQuestType] = useState("RATING")

  // EAP Search state
  const [eapSearch, setEapSearch] = useState("")

  // Fetch initial data
  const loadEmployeeData = useCallback(async () => {
    setLoadingChallenges(true)
    setLoadingGoals(true)
    setLoadingSurveys(true)
    try {
      const [chalRes, goalRes, survRes] = await Promise.all([
        apiClient.listWellnessChallengesWithUserStatus(),
        apiClient.listWellnessGoals(),
        apiClient.listWellnessSurveysWithUserStatus()
      ])
      
      if (chalRes.success) setChallenges(chalRes.data || [])
      if (goalRes.success) setGoals(goalRes.data || [])
      if (survRes.success) setSurveys(survRes.data || [])
    } catch (err) {
      toast.error("Failed to load employee wellness details")
    } finally {
      setLoadingChallenges(false)
      setLoadingGoals(false)
      setLoadingSurveys(false)
    }
  }, [])

  const loadHrData = useCallback(async () => {
    if (!isHrAdmin) return
    setLoadingPrograms(true)
    setLoadingRoi(true)
    try {
      const [progRes, roiRes] = await Promise.all([
        apiClient.listWellnessPrograms(),
        apiClient.getWellnessRoi()
      ])

      if (progRes.success) setPrograms(progRes.data || [])
      if (roiRes.success) setRoiData(roiRes.data)
    } catch (err) {
      toast.error("Failed to load HR analytics data")
    } finally {
      setLoadingPrograms(false)
      setLoadingRoi(false)
    }
  }, [isHrAdmin])

  useEffect(() => {
    loadEmployeeData()
    if (activeMainTab === "admin" && isHrAdmin) {
      loadHrData()
    }
  }, [activeMainTab, isHrAdmin, loadEmployeeData, loadHrData])

  // Challenge Actions
  const handleJoinChallenge = async (id: string) => {
    try {
      const res = await apiClient.joinWellnessChallenge(id)
      if (res.success) {
        toast.success(res.message || "Successfully joined challenge!")
        loadEmployeeData()
      } else {
        toast.error(res.message || "Could not join challenge")
      }
    } catch (err) {
      toast.error("API error joining challenge")
    }
  }

  const handleOpenLogProgress = (chal: any) => {
    setSelectedChallenge(chal)
    setProgressLogVal(0)
    setLogProgressOpen(true)
  }

  const handleSaveChallengeProgress = async () => {
    if (!selectedChallenge || progressLogVal <= 0) return
    setSubmittingProgress(true)
    try {
      const res = await apiClient.logWellnessChallengeProgress(selectedChallenge.id, progressLogVal)
      if (res.success) {
        toast.success(res.message || "Progress updated successfully!")
        setLogProgressOpen(false)
        loadEmployeeData()
      } else {
        toast.error(res.message || "Failed to log progress")
      }
    } catch (err) {
      toast.error("Error saving progress")
    } finally {
      setSubmittingProgress(false)
    }
  }

  const handleOpenLeaderboard = async (chal: any) => {
    setSelectedChallenge(chal)
    setLeaderboard([])
    setLeaderboardOpen(true)
    setLoadingLeaderboard(true)
    try {
      const res = await apiClient.getWellnessChallengeLeaderboard(chal.id)
      if (res.success) {
        setLeaderboard(res.data || [])
      }
    } catch (err) {
      toast.error("Error loading leaderboard")
    } finally {
      setLoadingLeaderboard(false)
    }
  }

  // Personal Goals Actions
  const handleCreatePersonalGoal = async () => {
    if (!newGoalTitle) {
      toast.error("Goal title is required")
      return
    }
    const end = newGoalEnd || new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString().split("T")[0] // default 1 week
    try {
      const res = await apiClient.createWellnessGoal({
        title: newGoalTitle,
        type: newGoalType,
        targetValue: Number(newGoalTarget),
        unit: newGoalUnit,
        startDate: new Date(newGoalStart).toISOString(),
        endDate: new Date(end).toISOString()
      })
      if (res.success) {
        toast.success("Wellness goal created!")
        setCreateGoalOpen(false)
        setNewGoalTitle("")
        loadEmployeeData()
      }
    } catch (err) {
      toast.error("Error creating personal goal")
    }
  }

  const handleGoalSliderChange = async (goalId: string, val: number) => {
    try {
      const res = await apiClient.updateWellnessGoalProgress(goalId, val)
      if (res.success) {
        // Optimistic UI updates
        setGoals((prev) =>
          prev.map((g) => (g.id === goalId ? { ...g, currentValue: val, status: val >= g.targetValue ? "ACHIEVED" : "IN_PROGRESS" } : g))
        )
        if (val >= goals.find((g) => g.id === goalId)?.targetValue) {
          toast.success("Goal achieved! Nice job!")
        }
      }
    } catch (err) {
      toast.error("Error updating goal value")
    }
  }

  // Wellness Surveys Actions
  const handleOpenTakeSurvey = (survey: any) => {
    setSelectedSurvey(survey)
    setSurveyAnswers({})
    setTakeSurveyOpen(true)
  }

  const handleSurveySubmit = async () => {
    if (!selectedSurvey) return
    setSubmittingSurvey(true)
    try {
      const res = await apiClient.submitWellnessSurveyResponse(selectedSurvey.id, surveyAnswers)
      if (res.success) {
        toast.success("Survey responses submitted! Thank you.")
        setTakeSurveyOpen(false)
        loadEmployeeData()
      }
    } catch (err) {
      toast.error("Error submitting survey responses")
    } finally {
      setSubmittingSurvey(false)
    }
  }

  // HR Program Actions
  const handleCreateProgram = async () => {
    if (!newProgTitle) {
      toast.error("Program title is required")
      return
    }
    try {
      const start = newProgStart ? new Date(newProgStart).toISOString() : undefined
      const end = newProgEnd ? new Date(newProgEnd).toISOString() : undefined
      const res = await apiClient.createWellnessProgram({
        title: newProgTitle,
        description: newProgDesc,
        category: newProgCategory,
        startDate: start,
        endDate: end,
        resources: { guidelines: newProgGuidelines }
      })
      if (res.success) {
        toast.success("Wellness program created successfully!")
        setCreateProgramOpen(false)
        setNewProgTitle("")
        setNewProgDesc("")
        loadHrData()
      }
    } catch (err) {
      toast.error("Error creating wellness program")
    }
  }

  const handleDeleteProgram = async (id: string) => {
    if (!confirm("Are you sure you want to delete this program and its associated challenges?")) return
    try {
      const res = await apiClient.deleteWellnessProgram(id)
      if (res.success) {
        toast.success("Program deleted")
        loadHrData()
      }
    } catch (err) {
      toast.error("Error deleting program")
    }
  }

  // HR Challenge Actions
  const handleCreateChallenge = async () => {
    if (!newChalProgId) {
      toast.error("Please select a Wellness Program")
      return
    }
    if (!newChalTitle || !newChalStart || !newChalEnd) {
      toast.error("Title and dates are required")
      return
    }
    try {
      const res = await apiClient.createWellnessChallenge({
        programId: newChalProgId,
        title: newChalTitle,
        description: newChalDesc,
        type: newChalType,
        targetValue: Number(newChalTarget),
        unit: newChalUnit,
        startDate: new Date(newChalStart).toISOString(),
        endDate: new Date(newChalEnd).toISOString(),
        rewardPoints: Number(newChalPoints)
      })
      if (res.success) {
        toast.success("Challenge scheduled and launched!")
        setCreateChallengeOpen(false)
        setNewChalTitle("")
        setNewChalDesc("")
        loadEmployeeData()
        loadHrData()
      }
    } catch (err) {
      toast.error("Error creating challenge")
    }
  }

  // HR Survey Actions
  const handleAddQuestionToBuilder = () => {
    if (!tempQuestText) return
    const id = "q_" + Math.random().toString(36).substr(2, 9)
    setNewSurvQuestions((prev) => [
      ...prev,
      { id, type: tempQuestType, question: tempQuestText }
    ])
    setTempQuestText("")
  }

  const handleRemoveQuestionFromBuilder = (id: string) => {
    setNewSurvQuestions((prev) => prev.filter((q) => q.id !== id))
  }

  const handleCreateSurvey = async () => {
    if (!newSurvTitle) {
      toast.error("Survey title is required")
      return
    }
    if (newSurvQuestions.length === 0) {
      toast.error("Please add at least one question")
      return
    }
    try {
      const closes = newSurvCloses ? new Date(newSurvCloses).toISOString() : undefined
      const res = await apiClient.createWellnessSurvey({
        title: newSurvTitle,
        description: newSurvDesc,
        questions: newSurvQuestions,
        isAnonymous: newSurvIsAnon,
        closesAt: closes
      })
      if (res.success) {
        toast.success("Custom Wellness Survey published!")
        setCreateSurveyOpen(false)
        setNewSurvTitle("")
        setNewSurvDesc("")
        setNewSurvQuestions([])
        loadEmployeeData()
      }
    } catch (err) {
      toast.error("Error creating wellness survey")
    }
  }

  // Pre-configured EAP Providers / Hotlines
  const staticEAPResources = [
    {
      title: "WorkSyncPro EAP Support Hotline",
      phone: "1-800-555-WELL (9355)",
      email: "support@eap-workplace.com",
      url: "https://www.eap-helpline.org",
      category: "24/7 Helpline",
      guidelines: "Fully confidential crisis management, financial advisory, and counseling portal."
    },
    {
      title: "BetterHelp Enterprise Portal",
      phone: "N/A",
      email: "support@betterhelp.com",
      url: "https://www.betterhelp.com",
      category: "Mental Counseling",
      guidelines: "Get professional, online therapy. Use corporate signup link to redeem 4 free sessions per month."
    },
    {
      title: "Headspace Corporate Wellness",
      phone: "N/A",
      email: "workplace@headspace.com",
      url: "https://www.headspace.com",
      category: "Mindfulness & Sleep",
      guidelines: "Redeem complimentary mindfulness, meditation, and stress reduction tools. Coupon code: WORKSYNCWELL."
    }
  ]

  const filteredEAP = staticEAPResources.filter(
    (res) =>
      res.title.toLowerCase().includes(eapSearch.toLowerCase()) ||
      res.category.toLowerCase().includes(eapSearch.toLowerCase())
  )

  // Chart Mappings
  const chartSavingsData = roiData
    ? [
        { name: "Healthcare Savings", value: roiData.savings.healthcareCost },
        { name: "Absenteeism Offset", value: roiData.savings.absenteeismCost }
      ]
    : []

  const chartRoiOverview = roiData
    ? [
        { name: "Investment", Amount: roiData.financials.investment },
        { name: "Net Return", Amount: roiData.financials.netReturn }
      ]
    : []

  return (
    <div className="flex flex-col space-y-6 p-6 max-w-7xl mx-auto w-full transition-all duration-300">
      
      {/* Header Panel */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-4 md:space-y-0 pb-4 border-b border-border">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <Heart className="h-7 w-7 text-rose-500 animate-pulse" />
            <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-rose-500 via-purple-600 to-blue-600 bg-clip-text text-transparent">
              {t("wellness.title", "Wellness & Engagement")}
            </h1>
          </div>
          <p className="text-muted-foreground text-sm max-w-xl">
            {t("wellness.subtitle", "Prioritize health, log fitness challenges, track personal wellness goals, and access support resources.")}
          </p>
        </div>

        {isHrAdmin && (
          <div className="flex bg-muted/60 p-1 rounded-xl border border-border/60 self-start md:self-auto">
            <Button
              variant={activeMainTab === "employee" ? "secondary" : "ghost"}
              className="rounded-lg text-xs py-1.5 h-8 font-medium transition-all"
              onClick={() => setActiveMainTab("employee")}
            >
              {t("wellness.tabEmployee", "Employee Wellness")}
            </Button>
            <Button
              variant={activeMainTab === "admin" ? "secondary" : "ghost"}
              className="rounded-lg text-xs py-1.5 h-8 font-medium transition-all"
              onClick={() => setActiveMainTab("admin")}
            >
              {t("wellness.tabAdmin", "HR Dashboard")}
            </Button>
          </div>
        )}
      </div>

      {activeMainTab === "employee" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Column 1 & 2: Active Modules */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Active Challenges */}
            <Card className="shadow-md border-border/80 bg-card/60 backdrop-blur-sm">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-lg font-bold flex items-center gap-2">
                    <Trophy className="h-5 w-5 text-amber-500" />
                    {t("wellness.challenges.title", "Active Challenges")}
                  </CardTitle>
                  <CardDescription>
                    Participate in gamified fitness campaigns and score reward points.
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                {loadingChallenges ? (
                  <CardGridSkeleton count={2} />
                ) : challenges.length === 0 ? (
                  <div className="text-center py-10 border border-dashed rounded-lg border-muted">
                    <Activity className="h-8 w-8 text-muted-foreground/60 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">
                      {t("wellness.challenges.noChallenges", "No active challenges available")}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {challenges.map((chal) => {
                      const isJoined = !!chal.enrollment
                      const isCompleted = chal.enrollment?.status === "COMPLETED"
                      const currentProgress = chal.enrollment?.progress || 0
                      const progressPct = Math.min((currentProgress / chal.targetValue) * 100, 100)
                      
                      return (
                        <div key={chal.id} className="flex flex-col border border-border/60 hover:border-primary/40 rounded-xl p-4 bg-background/50 hover:bg-background/80 transition-all duration-200 shadow-sm relative overflow-hidden group">
                          {isCompleted && (
                            <div className="absolute top-0 right-0 bg-emerald-500 text-white text-[10px] px-2 py-0.5 rounded-bl-lg font-semibold flex items-center gap-1">
                              <CheckCircle className="h-3 w-3" /> Completed
                            </div>
                          )}
                          <div className="flex justify-between items-start mb-2">
                            <span className="text-[10px] font-bold text-primary uppercase tracking-wide px-2 py-0.5 bg-primary/10 rounded-md">
                              {chal.type}
                            </span>
                            <span className="text-xs font-medium text-amber-600 dark:text-amber-400 flex items-center gap-1">
                              <Flame className="h-3.5 w-3.5 fill-current animate-pulse text-rose-500" />
                              {chal.rewardPoints} {t("wellness.challenges.points", "points")}
                            </span>
                          </div>
                          
                          <h3 className="font-semibold text-sm text-foreground mb-1 group-hover:text-primary transition-colors">
                            {chal.title}
                          </h3>
                          <p className="text-xs text-muted-foreground line-clamp-2 mb-3">
                            {chal.description || "No description provided."}
                          </p>

                          <div className="text-[11px] text-muted-foreground flex justify-between mb-1">
                            <span>Target: {chal.targetValue} {chal.unit}</span>
                            {isJoined && <span>Logged: {currentProgress} {chal.unit}</span>}
                          </div>

                          {isJoined && (
                            <Progress value={progressPct} className="h-2 mb-4 bg-muted" />
                          )}

                          <div className="flex gap-2 mt-auto">
                            {!isJoined ? (
                              <Button
                                className="w-full text-xs font-semibold h-8 bg-gradient-to-r from-rose-500 to-indigo-500 hover:from-rose-600 hover:to-indigo-600 text-white rounded-lg shadow-sm"
                                onClick={() => handleJoinChallenge(chal.id)}
                              >
                                {t("wellness.challenges.join", "Join Challenge")}
                              </Button>
                            ) : (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="w-full text-xs h-8 rounded-lg"
                                  onClick={() => handleOpenLogProgress(chal)}
                                >
                                  {t("wellness.challenges.logProgress", "Log Progress")}
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-xs h-8 px-2 hover:bg-muted text-muted-foreground"
                                  title="Leaderboard"
                                  onClick={() => handleOpenLeaderboard(chal)}
                                >
                                  <Trophy className="h-4 w-4 text-amber-500" />
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* My Personal Goals */}
            <Card className="shadow-md border-border/80 bg-card/60 backdrop-blur-sm">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-lg font-bold flex items-center gap-2">
                    <Activity className="h-5 w-5 text-indigo-500" />
                    {t("wellness.goals.title", "Personal Goals")}
                  </CardTitle>
                  <CardDescription>
                    Define your own health parameters and slide to log actual daily milestones.
                  </CardDescription>
                </div>
                <Button
                  onClick={() => setCreateGoalOpen(true)}
                  size="sm"
                  className="rounded-lg text-xs h-8 gap-1.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t("wellness.goals.create", "Create Goal")}
                </Button>
              </CardHeader>
              <CardContent>
                {loadingGoals ? (
                  <TableSkeleton rows={3} />
                ) : goals.length === 0 ? (
                  <div className="text-center py-10 border border-dashed rounded-lg border-muted">
                    <Award className="h-8 w-8 text-muted-foreground/60 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">
                      {t("wellness.goals.noGoals", "No personal goals created yet")}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {goals.map((goal) => {
                      const progressPct = Math.min((goal.currentValue / goal.targetValue) * 100, 100)
                      const isAchieved = goal.status === "ACHIEVED"
                      
                      return (
                        <div key={goal.id} className="border border-border/60 p-4 rounded-xl bg-background/40 hover:bg-background/60 transition-all shadow-sm">
                          <div className="flex flex-col md:flex-row justify-between md:items-center gap-3 mb-3">
                            <div className="space-y-0.5">
                              <h4 className="font-semibold text-sm text-foreground flex items-center gap-2">
                                {goal.title}
                                {isAchieved ? (
                                  <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 text-[10px] py-0 border-emerald-200">
                                    {t("wellness.goals.achieved", "Achieved")}
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="text-[10px] text-muted-foreground py-0">
                                    {t("wellness.goals.inProgress", "In Progress")}
                                  </Badge>
                                )}
                              </h4>
                              <p className="text-xs text-muted-foreground flex items-center gap-2">
                                <span>Target: {goal.targetValue} {goal.unit}</span>
                                <span>•</span>
                                <span>Deadline: {new Date(goal.endDate).toLocaleDateString()}</span>
                              </p>
                            </div>
                            <div className="text-xs font-semibold text-right text-muted-foreground">
                              {goal.currentValue} / {goal.targetValue} {goal.unit} ({Math.round(progressPct)}%)
                            </div>
                          </div>

                          <div className="flex items-center gap-4">
                            <Slider
                              value={[goal.currentValue]}
                              max={goal.targetValue * 1.2}
                              step={goal.targetValue / 100}
                              className="flex-1"
                              onValueChange={([val]) => handleGoalSliderChange(goal.id, Number(val))}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* EAP and Markdown guidelines */}
            <Card className="shadow-md border-border/80 bg-card/60 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-lg font-bold flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-blue-500" />
                  {t("wellness.eap.title", "Mental Health & EAP Directory")}
                </CardTitle>
                <CardDescription>
                  {t("wellness.eap.subtitle", "Access mental health support, EAP helplines, and guidelines.")}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center space-x-2">
                  <Input
                    placeholder="Search resources..."
                    value={eapSearch}
                    onChange={(e) => setEapSearch(e.target.value)}
                    className="max-w-sm h-9 text-xs rounded-lg"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredEAP.map((res, index) => (
                    <div key={index} className="border border-border/50 bg-background/30 rounded-xl p-4 flex flex-col justify-between hover:shadow-sm transition-all">
                      <div className="space-y-2">
                        <div className="flex justify-between items-start">
                          <h4 className="font-semibold text-sm text-foreground">{res.title}</h4>
                          <span className="text-[10px] font-semibold text-muted-foreground bg-muted px-2 py-0.5 rounded">
                            {res.category}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">{res.guidelines}</p>
                        
                        {res.phone !== "N/A" && (
                          <p className="text-xs font-medium text-primary">
                            Phone: <span className="underline">{res.phone}</span>
                          </p>
                        )}
                      </div>

                      <Button
                        variant="link"
                        size="sm"
                        className="text-xs p-0 h-6 font-semibold justify-start text-indigo-500 hover:text-indigo-600 gap-1 mt-4"
                        onClick={() => window.open(res.url, "_blank")}
                      >
                        {t("wellness.eap.externalLink", "Visit Resource Portal")}
                        <ChevronRight className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>

                {programs.length > 0 && programs.map((prog) => {
                  const guidelines = prog.resources?.guidelines
                  if (!guidelines) return null
                  return (
                    <div key={prog.id} className="border border-border/80 rounded-xl p-5 bg-background/50 mt-4">
                      <div className="flex items-center space-x-2 pb-2 mb-3 border-b border-border/60">
                        <Shield className="h-4 w-4 text-emerald-500" />
                        <h4 className="font-bold text-sm text-foreground">{prog.title} Support guidelines</h4>
                      </div>
                      <MarkdownRenderer content={guidelines} />
                    </div>
                  )
                })}
              </CardContent>
            </Card>

          </div>

          {/* Column 3: Surveys & Sidebar widgets */}
          <div className="space-y-6">
            
            {/* Active Wellness Surveys */}
            <Card className="shadow-md border-border/80 bg-card/60 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-lg font-bold flex items-center gap-2">
                  <FileText className="h-5 w-5 text-purple-500" />
                  {t("wellness.surveys.title", "Wellness Surveys")}
                </CardTitle>
                <CardDescription>
                  Help HR evaluate company wellness programs and voice suggestions.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {loadingSurveys ? (
                  <CardGridSkeleton count={1} />
                ) : surveys.length === 0 ? (
                  <div className="text-center py-6 border border-dashed rounded-lg border-muted">
                    <HelpCircle className="h-6 w-6 text-muted-foreground/50 mx-auto mb-1" />
                    <p className="text-xs text-muted-foreground">
                      {t("wellness.surveys.noSurveys", "No active surveys available")}
                    </p>
                  </div>
                ) : (
                  surveys.map((surv) => {
                    const hasSubmitted = surv.responded
                    
                    return (
                      <div key={surv.id} className="border border-border/60 rounded-xl p-4 bg-background/50 hover:bg-background/80 transition-all shadow-sm space-y-3">
                        <div className="flex justify-between items-start">
                          <h4 className="font-bold text-sm text-foreground leading-snug">{surv.title}</h4>
                          <span className="text-[10px] font-semibold tracking-wide uppercase px-2 py-0.5 rounded bg-muted/80 text-muted-foreground border border-border/40">
                            {surv.isAnonymous ? t("wellness.surveys.anonymous", "Anonymous") : t("wellness.surveys.nonAnonymous", "Non-Anonymous")}
                          </span>
                        </div>

                        {surv.description && (
                          <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                            {surv.description}
                          </p>
                        )}

                        <div className="flex justify-between items-center text-[10px] text-muted-foreground pt-2">
                          <span>
                            {surv.closesAt ? `${t("wellness.surveys.closesAt", "Closes at")}: ${new Date(surv.closesAt).toLocaleDateString()}` : "Open always"}
                          </span>
                          
                          {hasSubmitted ? (
                            <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 text-[10px] px-2 py-0 border-emerald-100 flex items-center gap-1">
                              <CheckCircle className="h-3 w-3" />
                              {t("wellness.surveys.responded", "Submitted")}
                            </Badge>
                          ) : (
                            <Button
                              size="sm"
                              className="text-xs h-7 rounded-md font-semibold bg-gradient-to-r from-purple-500 to-indigo-500 hover:from-purple-600 hover:to-indigo-600 text-white"
                              onClick={() => handleOpenTakeSurvey(surv)}
                            >
                              {t("wellness.surveys.take", "Take Survey")}
                            </Button>
                          )}
                        </div>
                      </div>
                    )
                  })
                )}
              </CardContent>
            </Card>

            {/* Quick tips & encouragement widget */}
            <Card className="shadow-sm border-border/80 bg-gradient-to-br from-indigo-500/10 via-purple-500/5 to-pink-500/10">
              <CardContent className="p-5 space-y-3">
                <div className="flex items-center space-x-2">
                  <Flame className="h-5 w-5 text-rose-500 animate-bounce" />
                  <h4 className="font-bold text-sm text-foreground">Weekly Health Boost</h4>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Drinking 2.5L of water and walking 8,000 steps daily reduces fatigue and increases cognitive focus by up to 20%. Join our weekly challenges to push goals together!
                </p>
              </CardContent>
            </Card>

          </div>

        </div>
      ) : (
        /* HR / ADMIN TAB PANEL */
        <div className="space-y-6">
          
          {/* ROI & Key stats metrics */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="shadow-sm border-border/60">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground font-semibold uppercase">{t("wellness.roi.activeUsers", "Active Users")}</p>
                  <p className="text-2xl font-black text-foreground">{roiData?.summary.activeUsers || 0}</p>
                </div>
                <div className="bg-blue-100 dark:bg-blue-950 p-2.5 rounded-lg text-blue-600 dark:text-blue-400">
                  <Users className="h-6 w-6" />
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-sm border-border/60">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground font-semibold uppercase">{t("wellness.roi.challengesCompleted", "Challenges Completed")}</p>
                  <p className="text-2xl font-black text-foreground">{roiData?.summary.completedChallenges || 0}</p>
                </div>
                <div className="bg-emerald-100 dark:bg-emerald-950 p-2.5 rounded-lg text-emerald-600 dark:text-emerald-400">
                  <Trophy className="h-6 w-6" />
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-sm border-border/60">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground font-semibold uppercase">{t("wellness.roi.absenteeismDaysSaved", "Absenteeism Days Saved")}</p>
                  <p className="text-2xl font-black text-foreground">{roiData?.summary.daysSaved || 0}</p>
                </div>
                <div className="bg-amber-100 dark:bg-amber-950 p-2.5 rounded-lg text-amber-600 dark:text-amber-400">
                  <Clock className="h-6 w-6" />
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-sm border-border/60 bg-gradient-to-r from-emerald-500/10 to-indigo-500/10 border-emerald-500/20">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground font-semibold uppercase">{t("wellness.roi.roiPercentage", "Projected ROI")}</p>
                  <p className="text-2xl font-black text-foreground">{roiData?.financials.roiPercent || 0}%</p>
                </div>
                <div className="bg-purple-100 dark:bg-purple-950 p-2.5 rounded-lg text-purple-600 dark:text-purple-400">
                  <TrendingUp className="h-6 w-6" />
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* ROI Charts */}
            <Card className="lg:col-span-2 shadow-md border-border/60">
              <CardHeader>
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-indigo-500" />
                  {t("wellness.roi.title", "Wellness ROI & Analytics")}
                </CardTitle>
                <CardDescription>
                  Savings model matches unique participant premiums ($150/user) and point completions ($250/absentee day offset).
                </CardDescription>
              </CardHeader>
              <CardContent className="h-80">
                {loadingRoi ? (
                  <CardGridSkeleton count={1} />
                ) : !roiData ? (
                  <div className="text-center py-20 text-muted-foreground text-sm">No data available</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={[
                        { name: "Healthcare Savings", Amount: roiData.savings.healthcareCost },
                        { name: "Absenteeism Saved", Amount: roiData.savings.absenteeismCost },
                        { name: "Program Cost", Amount: roiData.financials.investment },
                        { name: "Net Saving", Amount: roiData.financials.netReturn }
                      ]}
                      margin={{ top: 20, right: 30, left: 10, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="name" stroke="#888888" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis stroke="#888888" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(val) => `$${val}`} />
                      <RechartsTooltip formatter={(val) => [`$${val}`, "Amount"]} contentStyle={{ borderRadius: "8px", border: "1px solid #e2e8f0" }} />
                      <Bar dataKey="Amount" fill="url(#colorSavings)" radius={[6, 6, 0, 0]} barSize={45}>
                        <defs>
                          <linearGradient id="colorSavings" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#6366f1" stopOpacity={0.9} />
                            <stop offset="100%" stopColor="#4f46e5" stopOpacity={0.6} />
                          </linearGradient>
                        </defs>
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            {/* Quick Actions Panel */}
            <Card className="shadow-md border-border/60">
              <CardHeader>
                <CardTitle className="text-base font-bold">HR Quick Actions</CardTitle>
                <CardDescription>Configure programs, challenges and custom wellness surveys.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <Button
                  onClick={() => setCreateProgramOpen(true)}
                  className="w-full justify-start text-xs font-semibold py-2 rounded-lg"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Define Wellness Program
                </Button>
                <Button
                  onClick={() => setCreateChallengeOpen(true)}
                  variant="outline"
                  className="w-full justify-start text-xs font-semibold py-2 rounded-lg"
                >
                  <Plus className="h-4 w-4 mr-2 text-indigo-500" />
                  Create Fitness Challenge
                </Button>
                <Button
                  onClick={() => setCreateSurveyOpen(true)}
                  variant="outline"
                  className="w-full justify-start text-xs font-semibold py-2 rounded-lg"
                >
                  <Plus className="h-4 w-4 mr-2 text-purple-500" />
                  Build Wellness Survey
                </Button>
              </CardContent>
            </Card>

          </div>

          {/* Program list table */}
          <Card className="shadow-md border-border/60">
            <CardHeader>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-indigo-500" />
                {t("wellness.programs.title", "Wellness Programs")}
              </CardTitle>
              <CardDescription>Active campaigns running in the organization.</CardDescription>
            </CardHeader>
            <CardContent>
              {loadingPrograms ? (
                <TableSkeleton rows={2} />
              ) : programs.length === 0 ? (
                <div className="text-center py-10 border border-dashed rounded-lg border-muted">
                  <p className="text-sm text-muted-foreground">
                    {t("wellness.programs.noPrograms", "No wellness programs defined yet")}
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Title</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Dates</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {programs.map((prog) => (
                      <TableRow key={prog.id}>
                        <TableCell className="font-semibold text-xs">{prog.title}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[10px]">
                            {prog.category}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {prog.startDate ? `${new Date(prog.startDate).toLocaleDateString()} - ${prog.endDate ? new Date(prog.endDate).toLocaleDateString() : 'N/A'}` : "Continuous"}
                        </TableCell>
                        <TableCell>
                          {prog.isActive ? (
                            <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 py-0 border-emerald-100 text-[10px]">Active</Badge>
                          ) : (
                            <Badge variant="secondary" className="py-0 text-[10px]">Inactive</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-rose-500 hover:bg-rose-500/10 rounded-lg"
                            onClick={() => handleDeleteProgram(prog.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

        </div>
      )}

      {/* ── DIALOGS ───────────────────────────────────────────────────────────── */}

      {/* Create Personal Goal Dialog */}
      <Dialog open={createGoalOpen} onOpenChange={setCreateGoalOpen}>
        <DialogContent className="max-w-md rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              {t("wellness.goals.formTitle", "New Wellness Goal")}
            </DialogTitle>
            <DialogDescription>Set a metric-based target to hold yourself accountable.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-3">
            <div className="space-y-1.5">
              <Label className="text-xs">{t("wellness.goals.goalName", "Goal Name")}</Label>
              <Input
                placeholder="e.g. Daily Water Intake"
                value={newGoalTitle}
                onChange={(e) => setNewGoalTitle(e.target.value)}
                className="h-9 text-xs rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">{t("wellness.goals.goalType", "Goal Type")}</Label>
                <Select value={newGoalType} onValueChange={setNewGoalType}>
                  <SelectTrigger className="h-9 text-xs rounded-lg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="STEPS">Steps</SelectItem>
                    <SelectItem value="WATER">Water Intake</SelectItem>
                    <SelectItem value="SLEEP">Sleep Time</SelectItem>
                    <SelectItem value="MEDITATION">Meditation Time</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t("wellness.goals.targetValue", "Target Value")}</Label>
                <Input
                  type="number"
                  value={newGoalTarget}
                  onChange={(e) => setNewGoalTarget(Number(e.target.value))}
                  className="h-9 text-xs rounded-lg"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t("wellness.goals.unit", "Unit")}</Label>
              <Input
                placeholder="e.g. steps, ml, hours, minutes"
                value={newGoalUnit}
                onChange={(e) => setNewGoalUnit(e.target.value)}
                className="h-9 text-xs rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">{t("wellness.goals.startDate", "Start Date")}</Label>
                <Input
                  type="date"
                  value={newGoalStart}
                  onChange={(e) => setNewGoalStart(e.target.value)}
                  className="h-9 text-xs rounded-lg"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t("wellness.goals.endDate", "End Date")}</Label>
                <Input
                  type="date"
                  value={newGoalEnd}
                  onChange={(e) => setNewGoalEnd(e.target.value)}
                  className="h-9 text-xs rounded-lg"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateGoalOpen(false)} className="rounded-lg h-9 text-xs">
              Cancel
            </Button>
            <Button onClick={handleCreatePersonalGoal} className="rounded-lg h-9 text-xs">
              {t("wellness.goals.save", "Save Goal")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Log Progress Dialog */}
      <Dialog open={logProgressOpen} onOpenChange={setCreateGoalOpen}>
        <DialogContent className="max-w-sm rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              {t("wellness.challenges.logProgress", "Log Progress")}
            </DialogTitle>
            <DialogDescription>
              {selectedChallenge?.title}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-3 text-center">
            <Label className="text-xs text-muted-foreground">
              {t("wellness.challenges.enterProgress", "Enter progress value to add")}:
            </Label>
            <div className="flex items-center justify-center space-x-2">
              <Input
                type="number"
                value={progressLogVal}
                onChange={(e) => setProgressLogVal(Number(e.target.value))}
                className="h-11 text-center font-bold text-lg w-32 rounded-lg border-2 border-primary/50"
              />
              <span className="font-semibold text-sm">{selectedChallenge?.unit}</span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLogProgressOpen(false)} className="rounded-lg h-9 text-xs">
              {t("wellness.challenges.close", "Close")}
            </Button>
            <Button onClick={handleSaveChallengeProgress} disabled={submittingProgress} className="rounded-lg h-9 text-xs bg-indigo-600 hover:bg-indigo-700">
              {submittingProgress ? t("wellness.challenges.submitting", "Submitting...") : "Submit Progress"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Leaderboard Dialog */}
      <Dialog open={leaderboardOpen} onOpenChange={setLeaderboardOpen}>
        <DialogContent className="max-w-md rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-500" />
              {selectedChallenge?.title} - {t("wellness.challenges.leaderboard", "Leaderboard")}
            </DialogTitle>
            <DialogDescription>Live ranking of enrolled employees.</DialogDescription>
          </DialogHeader>
          <div className="py-3 max-h-80 overflow-y-auto">
            {loadingLeaderboard ? (
              <TableSkeleton rows={3} />
            ) : leaderboard.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-xs">
                No participants joined this challenge yet. Be the first!
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16">Rank</TableHead>
                    <TableHead>Employee</TableHead>
                    <TableHead className="text-right">Progress</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leaderboard.map((row, idx) => {
                    const isWinner = idx === 0
                    return (
                      <TableRow key={row.id}>
                        <TableCell className="font-extrabold text-xs">
                          {isWinner ? (
                            <span className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-amber-100 text-amber-600 animate-bounce">
                              🥇
                            </span>
                          ) : idx === 1 ? (
                            <span className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-slate-100 text-slate-600">
                              🥈
                            </span>
                          ) : idx === 2 ? (
                            <span className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-amber-50/50 text-amber-700">
                              🥉
                            </span>
                          ) : (
                            `#${idx + 1}`
                          )}
                        </TableCell>
                        <TableCell className="text-xs font-semibold">
                          {row.user?.firstName} {row.user?.lastName}
                        </TableCell>
                        <TableCell className="text-right text-xs font-bold text-indigo-500">
                          {row.progress} {selectedChallenge?.unit}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </div>
          <DialogFooter>
            <Button onClick={() => setLeaderboardOpen(false)} className="rounded-lg h-9 text-xs">
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Take Survey Dialog */}
      <Dialog open={takeSurveyOpen} onOpenChange={setTakeSurveyOpen}>
        <DialogContent className="max-w-lg rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">{selectedSurvey?.title}</DialogTitle>
            <DialogDescription>{selectedSurvey?.description || "Please submit your honest answers below."}</DialogDescription>
          </DialogHeader>
          <div className="space-y-5 py-3 max-h-96 overflow-y-auto px-1">
            {selectedSurvey?.questions && (selectedSurvey.questions as any[]).map((q) => (
              <div key={q.id} className="space-y-2">
                <Label className="text-xs font-semibold text-foreground">{q.question}</Label>
                {q.type === "RATING" ? (
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((num) => (
                      <Button
                        key={num}
                        variant={surveyAnswers[q.id] === num ? "default" : "outline"}
                        className="h-10 w-10 p-0 text-sm font-bold rounded-lg"
                        onClick={() => setSurveyAnswers((prev) => ({ ...prev, [q.id]: num }))}
                      >
                        {num}
                      </Button>
                    ))}
                  </div>
                ) : q.type === "TEXT" ? (
                  <Input
                    placeholder="Enter answer..."
                    value={surveyAnswers[q.id] || ""}
                    onChange={(e) => setSurveyAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                    className="h-9 text-xs rounded-lg"
                  />
                ) : (
                  <div className="text-xs text-muted-foreground">Unsupported question type</div>
                )}
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTakeSurveyOpen(false)} className="rounded-lg h-9 text-xs">
              Cancel
            </Button>
            <Button onClick={handleSurveySubmit} disabled={submittingSurvey} className="rounded-lg h-9 text-xs bg-gradient-to-r from-purple-500 to-indigo-500 text-white">
              {submittingSurvey ? "Submitting..." : t("wellness.surveys.submit", "Submit Survey")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Define Program Dialog */}
      <Dialog open={createProgramOpen} onOpenChange={setCreateProgramOpen}>
        <DialogContent className="max-w-lg rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              Create Wellness Program
            </DialogTitle>
            <DialogDescription>Define a corporate wellness category with specialized EAP guidelines.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Program Title</Label>
              <Input
                placeholder="e.g. Mental Health Support Program"
                value={newProgTitle}
                onChange={(e) => setNewProgTitle(e.target.value)}
                className="h-9 text-xs rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Description</Label>
              <Input
                placeholder="Brief summary..."
                value={newProgDesc}
                onChange={(e) => setNewProgDesc(e.target.value)}
                className="h-9 text-xs rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Category</Label>
                <Select value={newProgCategory} onValueChange={setNewProgCategory}>
                  <SelectTrigger className="h-9 text-xs rounded-lg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PHYSICAL">Physical Fitness</SelectItem>
                    <SelectItem value="MENTAL">Mental Health</SelectItem>
                    <SelectItem value="NUTRITIONAL">Nutritional</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Guidelines (Markdown)</Label>
                <textarea
                  value={newProgGuidelines}
                  onChange={(e) => setNewProgGuidelines(e.target.value)}
                  className="h-24 w-full p-2 text-xs border rounded-lg resize-none"
                  placeholder="# Enter markdown guidelines here..."
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Start Date</Label>
                <Input type="date" value={newProgStart} onChange={(e) => setNewProgStart(e.target.value)} className="h-9 text-xs rounded-lg" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">End Date</Label>
                <Input type="date" value={newProgEnd} onChange={(e) => setNewProgEnd(e.target.value)} className="h-9 text-xs rounded-lg" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateProgramOpen(false)} className="rounded-lg h-9 text-xs">
              Cancel
            </Button>
            <Button onClick={handleCreateProgram} className="rounded-lg h-9 text-xs">
              Create Program
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Fitness Challenge Dialog */}
      <Dialog open={createChallengeOpen} onOpenChange={setCreateChallengeOpen}>
        <DialogContent className="max-w-md rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              Launch Fitness Challenge
            </DialogTitle>
            <DialogDescription>Add a metrics-driven campaign for active users to log achievements.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Parent Wellness Program</Label>
              <Select value={newChalProgId} onValueChange={setNewChalProgId}>
                <SelectTrigger className="h-9 text-xs rounded-lg">
                  <SelectValue placeholder="Select Program..." />
                </SelectTrigger>
                <SelectContent>
                  {programs.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Challenge Title</Label>
              <Input
                placeholder="e.g. Water hydration marathon"
                value={newChalTitle}
                onChange={(e) => setNewChalTitle(e.target.value)}
                className="h-9 text-xs rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Challenge Type</Label>
                <Select value={newChalType} onValueChange={setNewChalType}>
                  <SelectTrigger className="h-9 text-xs rounded-lg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="STEPS">Steps Marathon</SelectItem>
                    <SelectItem value="HYDRATION">Water Intake</SelectItem>
                    <SelectItem value="SLEEP">Sleep Tracker</SelectItem>
                    <SelectItem value="MEDITATION">Mindful breathing</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Target Target Value</Label>
                <Input
                  type="number"
                  value={newChalTarget}
                  onChange={(e) => setNewChalTarget(Number(e.target.value))}
                  className="h-9 text-xs rounded-lg"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Unit</Label>
                <Input placeholder="steps, ml, hours" value={newChalUnit} onChange={(e) => setNewChalUnit(e.target.value)} className="h-9 text-xs rounded-lg" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Reward Points</Label>
                <Input type="number" value={newChalPoints} onChange={(e) => setNewChalPoints(Number(e.target.value))} className="h-9 text-xs rounded-lg" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Start Date</Label>
                <Input type="date" value={newChalStart} onChange={(e) => setNewChalStart(e.target.value)} className="h-9 text-xs rounded-lg" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">End Date</Label>
                <Input type="date" value={newChalEnd} onChange={(e) => setNewChalEnd(e.target.value)} className="h-9 text-xs rounded-lg" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateChallengeOpen(false)} className="rounded-lg h-9 text-xs">
              Cancel
            </Button>
            <Button onClick={handleCreateChallenge} className="rounded-lg h-9 text-xs">
              Launch Challenge
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Build Wellness Survey Dialog */}
      <Dialog open={createSurveyOpen} onOpenChange={setCreateSurveyOpen}>
        <DialogContent className="max-w-lg rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              Publish Wellness Survey
            </DialogTitle>
            <DialogDescription>Create custom rating or text questionnaires.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-3 max-h-96 overflow-y-auto px-1">
            <div className="space-y-1.5">
              <Label className="text-xs">Survey Title</Label>
              <Input
                placeholder="e.g. Monthly stress check-in"
                value={newSurvTitle}
                onChange={(e) => setNewSurvTitle(e.target.value)}
                className="h-9 text-xs rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Description</Label>
              <Input
                placeholder="Summary description..."
                value={newSurvDesc}
                onChange={(e) => setNewSurvDesc(e.target.value)}
                className="h-9 text-xs rounded-lg"
              />
            </div>
            <div className="flex items-center space-x-2">
              <Switch checked={newSurvIsAnon} onCheckedChange={setNewSurvIsAnon} />
              <Label className="text-xs">Anonymize Employee Responses</Label>
            </div>
            
            <div className="border border-border/80 rounded-lg p-3 space-y-3 bg-muted/40">
              <Label className="text-xs font-bold text-foreground">Add Custom Question</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="Question text..."
                  value={tempQuestText}
                  onChange={(e) => setTempQuestText(e.target.value)}
                  className="h-9 text-xs rounded-lg flex-1"
                />
                <Select value={tempQuestType} onValueChange={setTempQuestType}>
                  <SelectTrigger className="h-9 text-xs rounded-lg w-28">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="RATING">Rating (1-5)</SelectItem>
                    <SelectItem value="TEXT">Free text</SelectItem>
                  </SelectContent>
                </Select>
                <Button onClick={handleAddQuestionToBuilder} size="sm" className="h-9 px-3 rounded-lg">Add</Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold">Questions List</Label>
              {newSurvQuestions.length === 0 ? (
                <p className="text-xs text-muted-foreground">No questions added yet.</p>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {newSurvQuestions.map((q) => (
                    <div key={q.id} className="flex justify-between items-center text-xs p-2 border rounded bg-background">
                      <span>{q.question} ({q.type})</span>
                      <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-rose-500 rounded" onClick={() => handleRemoveQuestionFromBuilder(q.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateSurveyOpen(false)} className="rounded-lg h-9 text-xs">
              Cancel
            </Button>
            <Button onClick={handleCreateSurvey} className="rounded-lg h-9 text-xs">
              Publish Survey
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
    </div>
  )
}

export default function WellnessPage() {
  return (
    <ProtectedRoute>
      <WellnessContent />
    </ProtectedRoute>
  )
}
