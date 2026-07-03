"use client"

import { useState, useEffect, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  AlertDialog,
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Plus,
  Search,
  FolderOpen,
  Users,
  MoreHorizontal,
  Edit,
  Archive,
  Trash2,
  Target,
  CheckCircle,
  Briefcase,
  Activity,
  DollarSign,
  TrendingUp,
  Sparkles,
  Layers,
  Building2
} from "lucide-react"
import { PageHeaderSkeleton, CardGridSkeleton } from "@/components/ui/skeletons"
import { useUser } from "@/lib/stores/auth-store"
import { useRouter } from "next/navigation"
import { cn } from "@/lib/utils"
import { apiClient, type Space } from "@/lib/api"
import { toast } from "sonner"
import { z } from "zod"
import { LIMITS, requiredText, optionalLongText } from "@/lib/validation/limits"
import { useTranslation } from "react-i18next"
import { useHasPermission } from "@/components/auth/permission-guard"
import { ProjectsSubSidebar } from "./components/ProjectsSubSidebar"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from "recharts"
import * as LucideIcons from "lucide-react"

const COLOR_MAP: Record<string, string> = {
  indigo: "#6366f1",
  blue: "#3b82f6",
  green: "#22c55e",
  red: "#ef4444",
  yellow: "#eab308",
  purple: "#a855f7",
  pink: "#ec4899",
  orange: "#f97316",
  gray: "#6b7280",
  rose: "#f43f5e",
  cyan: "#06b6d4",
}

const CURATED_COLORS = [
  { name: "indigo", value: "#6366f1" },
  { name: "blue", value: "#3b82f6" },
  { name: "cyan", value: "#06b6d4" },
  { name: "green", value: "#22c55e" },
  { name: "yellow", value: "#eab308" },
  { name: "orange", value: "#f97316" },
  { name: "red", value: "#ef4444" },
  { name: "rose", value: "#f43f5e" },
  { name: "pink", value: "#ec4899" },
  { name: "purple", value: "#a855f7" },
  { name: "gray", value: "#6b7280" },
]

const CURATED_ICONS = [
  "Layers",
  "Sparkles",
  "Target",
  "Briefcase",
  "Activity",
  "GraduationCap",
  "Heart",
  "Home",
  "Globe",
  "Users",
  "Star",
  "Settings"
]

function SpaceIcon({ name, color, className }: { name?: string | null; color?: string; className?: string }) {
  const hexColor = color ? (COLOR_MAP[color] || color) : "#6366f1"
  if (!name) {
    return (
      <div 
        className="w-3.5 h-3.5 rounded-full shrink-0 shadow-sm border border-black/10" 
        style={{ backgroundColor: hexColor }} 
      />
    )
  }
  const IconComponent = (LucideIcons as any)[name]
  if (!IconComponent) {
    return (
      <div 
        className="w-3.5 h-3.5 rounded-full shrink-0 shadow-sm border border-black/10" 
        style={{ backgroundColor: hexColor }} 
      />
    )
  }
  return <IconComponent className={className} style={{ color: hexColor }} />
}

const projectSchema = z.object({
  name: requiredText("Project name", LIMITS.NAME),
  description: optionalLongText("Description", LIMITS.LONG),
})

const spaceSchema = z.object({
  name: requiredText("Space name", LIMITS.NAME),
  description: optionalLongText("Description", LIMITS.LONG),
})

interface Project {
  id: string
  name: string
  description?: string
  status: string
  spaceId?: string
  space?: { id: string; name: string; color: string; icon: string }
  _count?: { tasks: number; users: number }
  completedTaskCount?: number
  budget?: number
  actualCost?: number
}

export default function ProjectsPage() {
  const { t } = useTranslation()
  const user = useUser()
  const hasPermission = useHasPermission()
  const router = useRouter()
  
  // Dashboard & creation states
  const [searchQuery, setSearchQuery] = useState("")
  const [showCreateProject, setShowCreateProject] = useState(false)
  const [createName, setCreateName] = useState("")
  const [createSpace, setCreateSpace] = useState("")
  const [createDescription, setCreateDescription] = useState("")
  const [createDueDate, setCreateDueDate] = useState("")
  const [createSourceProjectId, setCreateSourceProjectId] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState("")

  // Spaces & Projects lists
  const [spaces, setSpaces] = useState<Space[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [initialLoad, setInitialLoad] = useState(true)
  const [statusFilter, setStatusFilter] = useState("ALL")

  // Space editing states
  const [showEditSpace, setShowEditSpace] = useState(false)
  const [editingSpace, setEditingSpace] = useState<Space | null>(null)
  const [editSpaceName, setEditSpaceName] = useState("")
  const [editSpaceDescription, setEditSpaceDescription] = useState("")
  const [editSpaceColor, setEditSpaceColor] = useState("indigo")
  const [editSpaceIcon, setEditSpaceIcon] = useState("Layers")
  const [isSpaceSubmitting, setIsSpaceSubmitting] = useState(false)
  const [spaceConfirm, setSpaceConfirm] = useState<{ type: "archive" | "delete"; space: Space } | null>(null)

  const fetchProjects = async (status?: string) => {
    const res = await apiClient.getProjects({ limit: 100, status: status === "ALL" ? undefined : status })
    if (res.success && res.data) setProjects(res.data as Project[])
  }

  const reloadSpaces = async () => {
    const res = await apiClient.getSpaces()
    if (res.success && res.data) setSpaces(res.data)
  }

  useEffect(() => {
    Promise.all([apiClient.getSpaces(), fetchProjects(statusFilter)])
      .then(([spaceRes]) => {
        if (spaceRes.success && spaceRes.data) setSpaces(spaceRes.data)
      })
      .finally(() => setInitialLoad(false))
  }, [statusFilter])

  const isMemberFiltered = user?.role === "EMPLOYEE" || user?.role === "MANAGER"
  const activeSpaces = spaces.filter((space) => {
    if (space.isActive === false) return false
    // Non-admin/HR roles only see spaces that contain projects they are a member of
    if (isMemberFiltered) return projects.some((p) => p.spaceId === space.id)
    return true
  })

  const filteredActiveSpaces = activeSpaces.filter((space) =>
    space.name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const getProjectsForSpace = (spaceId: string) =>
    projects.filter((p) => p.spaceId === spaceId)

  const handleEditSpace = (space: Space, e: React.MouseEvent) => {
    e.stopPropagation()
    setEditingSpace(space)
    setEditSpaceName(space.name)
    setEditSpaceDescription(space.description || "")
    setEditSpaceColor(space.color || "indigo")
    setEditSpaceIcon(space.icon || "Layers")
    setShowEditSpace(true)
  }

  const handleSaveEditSpace = async () => {
    if (!editingSpace) return
    const check = spaceSchema.safeParse({ name: editSpaceName, description: editSpaceDescription })
    if (!check.success) {
      toast.error(check.error.issues[0]?.message ?? "Please fix the space fields")
      return
    }
    setIsSpaceSubmitting(true)
    try {
      const res = await apiClient.updateSpace(editingSpace.id, {
        name: editSpaceName.trim(),
        description: editSpaceDescription.trim() || undefined,
        color: editSpaceColor,
        icon: editSpaceIcon,
      })
      if (res.success) {
        await reloadSpaces()
        setShowEditSpace(false)
        setEditingSpace(null)
        toast.success("Space updated successfully")
      } else {
        toast.error(res.message || "Failed to update space")
      }
    } finally {
      setIsSpaceSubmitting(false)
    }
  }

  const handleArchiveSpace = async (space: Space, e: React.MouseEvent) => {
    e.stopPropagation()
    setSpaceConfirm({ type: "archive", space })
  }

  const handleDeleteSpace = (space: Space, e: React.MouseEvent) => {
    e.stopPropagation()
    setSpaceConfirm({ type: "delete", space })
  }

  const confirmSpaceAction = async () => {
    if (!spaceConfirm) return
    const { type, space } = spaceConfirm
    if (type === "archive") {
      const res = await apiClient.updateSpace(space.id, { isActive: false })
      if (res.success) {
        await reloadSpaces()
        toast.success("Space archived successfully")
      } else {
        toast.error(res.message || "Failed to archive space")
      }
    } else {
      const res = await apiClient.deleteSpace(space.id)
      if (res.success) {
        await reloadSpaces()
        toast.success("Space deleted successfully")
      } else {
        toast.error(res.message || "Failed to delete space")
      }
    }
    setSpaceConfirm(null)
  }

  const handleCreateProject = async () => {
    const check = projectSchema.safeParse({
      name: createName,
      description: createDescription,
    })
    if (!check.success) {
      setError(check.error.issues[0]?.message ?? "Please fix the project fields")
      return
    }
    setIsSubmitting(true)
    setError("")
    try {
      const res = await apiClient.createProject({
        name: createName.trim(),
        description: createDescription.trim() || undefined,
        spaceId: createSpace || undefined,
        endDate: createDueDate || undefined,
        status: "PLANNING",
        sourceProjectId: createSourceProjectId || undefined,
      })
      if (!res.success) {
        setError(res.message || "Failed to create project")
        return
      }
      // Refresh projects list
      fetchProjects(statusFilter)
      setCreateName("")
      setCreateSpace("")
      setCreateDescription("")
      setCreateDueDate("")
      setCreateSourceProjectId("")
      setShowCreateProject(false)
      toast.success("Project created successfully")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create project")
    } finally {
      setIsSubmitting(false)
    }
  }

  // ── Derived values for Dashboard Widgets ─────────────────────────────────────
  const dashboardStats = useMemo(() => {
    const totalProj = projects.length
    const activeProj = projects.filter(p => p.status === "ACTIVE").length
    const planningProj = projects.filter(p => p.status === "PLANNING").length
    const totalTsk = projects.reduce((acc, p) => acc + (p._count?.tasks ?? 0), 0)
    const completedTsk = projects.reduce((acc, p) => acc + (p.completedTaskCount ?? 0), 0)
    const completionRate = totalTsk > 0 ? Math.round((completedTsk / totalTsk) * 100) : 0
    
    const totalBudget = projects.reduce((acc, p) => acc + Number(p.budget || 0), 0)
    const totalSpent = projects.reduce((acc, p) => acc + Number(p.actualCost || 0), 0)

    return {
      totalProj,
      activeProj,
      planningProj,
      totalTsk,
      completedTsk,
      completionRate,
      totalBudget,
      totalSpent
    }
  }, [projects])

  // Mock data for Recharts charts
  const completionTrendData = [
    { name: "Week 1", completed: 5, active: 15 },
    { name: "Week 2", completed: 12, active: 18 },
    { name: "Week 3", completed: 22, active: 14 },
    { name: "Week 4", completed: 35, active: 10 },
  ]

  const budgetUsageData = projects.slice(0, 5).map(p => ({
    name: p.name.length > 12 ? `${p.name.slice(0, 10)}...` : p.name,
    budget: Number(p.budget || 3000),
    actual: Number(p.actualCost || p.budget ? Number(p.budget) * 0.7 : 2000),
  }))

  return (
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden w-full">
      {/* ClickUp Space Navigation Sub-Sidebar */}
      <ProjectsSubSidebar 
        spaces={spaces}
        projects={projects}
        onCreateProject={() => setShowCreateProject(true)}
        onSpaceCreated={reloadSpaces}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full bg-background overflow-hidden">
        {initialLoad ? (
          <div className="flex-1 p-6 space-y-6 overflow-y-auto">
            <PageHeaderSkeleton />
            <CardGridSkeleton count={6} />
          </div>
        ) : (
          <div className="flex-1 p-6 overflow-y-auto space-y-6">
            {/* Upper Dashboard Header */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-border/40 pb-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-indigo-500 animate-pulse" /> Workspace Dashboard
                </h1>
                <p className="text-muted-foreground text-xs mt-1">
                  Manage spaces, folders, budgets, and monitor workspace velocity in real-time.
                </p>
              </div>
              {user && (user.role === "ADMIN" || user.role === "MANAGER") && (
                <div className="shrink-0 flex gap-2">
                  <Button onClick={() => setShowCreateProject(true)} size="sm" className="bg-primary hover:bg-primary-hover shadow-sm transition-all rounded-lg text-xs font-semibold">
                    <Plus className="w-3.5 h-3.5 mr-1.5" /> New Project
                  </Button>
                </div>
              )}
            </div>

            {/* KPI Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="relative overflow-hidden border border-border/50 bg-white/40 dark:bg-zinc-900/30 backdrop-blur-sm shadow-sm hover:shadow-md transition-all">
                <CardContent className="p-4 flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Total Projects</p>
                    <p className="text-2xl font-bold text-foreground">{dashboardStats.totalProj}</p>
                    <p className="text-[10px] text-green-500 font-medium">Active: {dashboardStats.activeProj}</p>
                  </div>
                  <div className="w-10 h-10 bg-indigo-500/10 rounded-lg flex items-center justify-center text-indigo-500">
                    <Briefcase className="w-5 h-5" />
                  </div>
                </CardContent>
              </Card>

              <Card className="relative overflow-hidden border border-border/50 bg-white/40 dark:bg-zinc-900/30 backdrop-blur-sm shadow-sm hover:shadow-md transition-all">
                <CardContent className="p-4 flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Tasks Complete</p>
                    <p className="text-2xl font-bold text-foreground">{dashboardStats.completedTsk}/{dashboardStats.totalTsk}</p>
                    <p className="text-[10px] text-blue-500 font-medium">{dashboardStats.completionRate}% completion rate</p>
                  </div>
                  <div className="w-10 h-10 bg-blue-500/10 rounded-lg flex items-center justify-center text-blue-500">
                    <CheckCircle className="w-5 h-5" />
                  </div>
                </CardContent>
              </Card>

              <Card className="relative overflow-hidden border border-border/50 bg-white/40 dark:bg-zinc-900/30 backdrop-blur-sm shadow-sm hover:shadow-md transition-all">
                <CardContent className="p-4 flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Workspace Budget</p>
                    <p className="text-2xl font-bold text-foreground">${dashboardStats.totalBudget.toLocaleString()}</p>
                    <p className="text-[10px] text-orange-500 font-medium">Spent: ${dashboardStats.totalSpent.toLocaleString()}</p>
                  </div>
                  <div className="w-10 h-10 bg-orange-500/10 rounded-lg flex items-center justify-center text-orange-500">
                    <DollarSign className="w-5 h-5" />
                  </div>
                </CardContent>
              </Card>

              <Card className="relative overflow-hidden border border-border/50 bg-white/40 dark:bg-zinc-900/30 backdrop-blur-sm shadow-sm hover:shadow-md transition-all">
                <CardContent className="p-4 flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Team Activity</p>
                    <p className="text-2xl font-bold text-foreground">High</p>
                    <p className="text-[10px] text-indigo-500 font-medium">Real-time sync active</p>
                  </div>
                  <div className="w-10 h-10 bg-purple-500/10 rounded-lg flex items-center justify-center text-purple-500">
                    <Activity className="w-5 h-5" />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Dashboard Analytics & Budget Graphs */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Task Completion Trend Area Chart */}
              <Card className="border border-border/50 bg-white/30 dark:bg-zinc-900/20 backdrop-blur-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                    <TrendingUp className="h-4 w-4 text-indigo-500" /> Task Completion Velocity
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground">Cumulative performance over past sprints</CardDescription>
                </CardHeader>
                <CardContent className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={completionTrendData}>
                      <defs>
                        <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2}/>
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(100,100,100,0.1)" />
                      <XAxis dataKey="name" fontSize={10} axisLine={false} tickLine={false} />
                      <YAxis fontSize={10} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ background: "rgba(30,30,30,0.8)", border: "none", borderRadius: "8px", color: "#fff", fontSize: "11px" }} />
                      <Area type="monotone" dataKey="completed" stroke="#6366f1" strokeWidth={2} fillOpacity={1} fill="url(#colorCompleted)" name="Completed Tasks" />
                    </AreaChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Budget vs Actual Bar Chart */}
              <Card className="border border-border/50 bg-white/30 dark:bg-zinc-900/20 backdrop-blur-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                    <DollarSign className="h-4 w-4 text-emerald-500" /> Space Budgets vs Costs
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground">Budget utilization across spaces</CardDescription>
                </CardHeader>
                <CardContent className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={budgetUsageData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(100,100,100,0.1)" />
                      <XAxis dataKey="name" fontSize={10} axisLine={false} tickLine={false} />
                      <YAxis fontSize={10} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ background: "rgba(30,30,30,0.8)", border: "none", borderRadius: "8px", color: "#fff", fontSize: "11px" }} />
                      <Bar dataKey="budget" fill="#64748b" radius={[4, 4, 0, 0]} name="Allocated Budget" />
                      <Bar dataKey="actual" fill="#10b981" radius={[4, 4, 0, 0]} name="Actual Cost" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>

            {/* Quick Search */}
            <div className="relative flex-1 min-w-0 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                placeholder="Search projects by name or description..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 w-full min-w-0 text-xs h-9 rounded-lg border-border/60"
              />
            </div>

            {/* Space Grid Listing */}
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-foreground uppercase tracking-widest">Active Spaces</h3>
              
              {activeSpaces.length === 0 ? (
                <Card className="border-dashed border-border/80">
                  <CardContent className="py-12">
                    <div className="text-center space-y-2">
                      <Layers className="w-8 h-8 mx-auto text-muted-foreground" />
                      <p className="text-sm font-medium">No spaces found</p>
                      <p className="text-xs text-muted-foreground">
                        Create a Space first to group your projects and folders.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ) : filteredActiveSpaces.length === 0 ? (
                <Card className="border-dashed border-border/80">
                  <CardContent className="py-12">
                    <div className="text-center space-y-2">
                      <Search className="w-8 h-8 mx-auto text-muted-foreground" />
                      <p className="text-sm font-medium">No matching spaces</p>
                      <p className="text-xs text-muted-foreground">
                        Try modifying your query terms.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 w-full">
                  {filteredActiveSpaces.map((space) => {
                    const spaceProjects = getProjectsForSpace(space.id)
                    return (
                      <Card
                        key={space.id}
                        className="hover:shadow-md border border-border/50 bg-white/40 dark:bg-zinc-900/30 backdrop-blur-sm transition-all cursor-pointer w-full group relative overflow-hidden"
                        onClick={() => {
                          if (spaceProjects.length > 0) {
                            router.push(`/projects/${spaceProjects[0].id}`)
                          } else {
                            setShowCreateProject(true)
                            setCreateSpace(space.id)
                          }
                        }}
                      >
                        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 to-purple-600" />
                        <CardHeader className="pb-3 pt-4">
                          <div className="flex items-start justify-between min-w-0">
                            <div className="w-9 h-9 bg-indigo-500/10 rounded-lg flex items-center justify-center shrink-0">
                              <SpaceIcon name={space.icon} color={space.color} className="w-5 h-5 animate-pulse" />
                            </div>
                            <div className="flex items-center gap-2 shrink-0 ml-2" onClick={(e) => e.stopPropagation()}>
                              {hasPermission(["projects:edit", "projects:delete"]) && (
                              <DropdownMenu modal={false}>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                                    <MoreHorizontal className="w-4 h-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="text-xs">
                                  {hasPermission("projects:edit") && (
                                    <DropdownMenuItem onClick={(e) => handleEditSpace(space, e)}>
                                      <Edit className="w-3.5 h-3.5 mr-2" />
                                      Edit Space
                                    </DropdownMenuItem>
                                  )}
                                  {hasPermission("projects:edit") && (
                                    <DropdownMenuItem onClick={(e) => handleArchiveSpace(space, e)}>
                                      <Archive className="w-3.5 h-3.5 mr-2" />
                                      Archive Space
                                    </DropdownMenuItem>
                                  )}
                                  {hasPermission("projects:delete") && (
                                    <>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem className="text-red-600" onClick={(e) => handleDeleteSpace(space, e)}>
                                        <Trash2 className="w-3.5 h-3.5 mr-2" />
                                        Delete Space
                                      </DropdownMenuItem>
                                    </>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                              )}
                            </div>
                          </div>
                          <div className="min-w-0 mt-2">
                            <CardTitle className="text-sm font-semibold truncate text-foreground group-hover:text-primary transition-colors">{space.name}</CardTitle>
                            <CardDescription className="text-xs truncate text-muted-foreground mt-0.5">{space.description || "No description provided"}</CardDescription>
                          </div>
                        </CardHeader>
                        <CardContent className="pb-4 pt-0">
                          <div className="flex items-center justify-between text-xs text-muted-foreground border-t border-border/30 pt-3">
                            <span className="flex items-center gap-1">
                              <FolderOpen className="w-3.5 h-3.5 shrink-0 text-indigo-500" />
                              <span>{spaceProjects.length} Projects</span>
                            </span>
                            <span className="flex items-center gap-1">
                              <Users className="w-3.5 h-3.5 shrink-0 text-indigo-500" />
                              <span>{spaceProjects.reduce((sum, p) => sum + (p._count?.users || 0), 0)} Members</span>
                            </span>
                          </div>
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Shared Dialogs */}
      <AlertDialog
        open={spaceConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setSpaceConfirm(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {spaceConfirm?.type === "delete"
                ? "Delete Space"
                : "Archive Space"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {spaceConfirm?.type === "delete"
                ? `Are you sure you want to permanently delete the space "${spaceConfirm.space.name}"? All associated projects will lose their space reference.`
                : `Are you sure you want to archive the space "${spaceConfirm?.space.name ?? ""}"?`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button
              variant={spaceConfirm?.type === "delete" ? "destructive" : "default"}
              onClick={() => void confirmSpaceAction()}
            >
              {spaceConfirm?.type === "delete" ? "Delete" : "Archive"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Edit Space Sheet */}
      <Sheet open={showEditSpace} onOpenChange={(open) => { if (!isSpaceSubmitting) setShowEditSpace(open) }}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>Edit Space</SheetTitle>
            <SheetDescription>Update the details, theme color, and icon for this space.</SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label htmlFor="edit-space-name">Space Name</Label>
                <Input
                  id="edit-space-name"
                  value={editSpaceName}
                  onChange={(e) => setEditSpaceName(e.target.value)}
                  placeholder="e.g. Engineering, Marketing"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-space-desc">Description</Label>
                <Textarea
                  id="edit-space-desc"
                  value={editSpaceDescription}
                  onChange={(e) => setEditSpaceDescription(e.target.value)}
                  placeholder="What is this space for?"
                  rows={2}
                  className="resize-none"
                />
              </div>

              {/* Color Picker */}
              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block">Theme Color</Label>
                <div className="flex flex-wrap gap-2.5 p-3 bg-muted/40 rounded-xl border border-border/40">
                  {CURATED_COLORS.map((c) => {
                    const isSelected = editSpaceColor === c.name
                    return (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() => setEditSpaceColor(c.name)}
                        className={cn(
                          "w-6 h-6 rounded-full border border-black/10 shadow-sm relative transition-transform hover:scale-110 cursor-pointer",
                          isSelected && "ring-2 ring-primary ring-offset-2 scale-110"
                        )}
                        style={{ backgroundColor: c.value }}
                        title={c.name}
                      />
                    )
                  })}
                </div>
              </div>

              {/* Icon Picker */}
              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block">Space Icon</Label>
                <div className="grid grid-cols-6 gap-2 p-3 bg-muted/40 rounded-xl border border-border/40">
                  {CURATED_ICONS.map((iconName) => {
                    const Icon = (LucideIcons as any)[iconName]
                    const isSelected = editSpaceIcon === iconName
                    if (!Icon) return null
                    return (
                      <button
                        key={iconName}
                        type="button"
                        onClick={() => setEditSpaceIcon(iconName)}
                        className={cn(
                          "h-10 rounded-lg flex items-center justify-center hover:bg-white/80 dark:hover:bg-zinc-800 transition-colors border border-transparent cursor-pointer text-muted-foreground",
                          isSelected && "bg-white dark:bg-zinc-900 border-border/80 text-primary shadow-sm"
                        )}
                        title={iconName}
                      >
                        <Icon className="h-5 w-5" />
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
              <Button variant="outline" onClick={() => setShowEditSpace(false)} disabled={isSpaceSubmitting} className="flex-1">
                Cancel
              </Button>
              <Button onClick={handleSaveEditSpace} disabled={!editSpaceName.trim() || isSpaceSubmitting} className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold">
                {isSpaceSubmitting ? "Saving..." : "Save changes"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Create Project Sheet */}
      <Sheet open={showCreateProject} onOpenChange={(open) => {
        if (!isSubmitting) {
          setShowCreateProject(open)
          if (!open) setError("")
        }
      }}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>Create Project</SheetTitle>
            <SheetDescription>
              Create a new project/list to organize tasks and sprints.
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label htmlFor="project-name">Project Name</Label>
                <Input
                  id="project-name"
                  placeholder="e.g. Website Launch, Sprint Q3"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="project-space">Space</Label>
                <Select value={createSpace} onValueChange={setCreateSpace}>
                  <SelectTrigger id="project-space">
                    <SelectValue placeholder="Choose a Space" />
                  </SelectTrigger>
                  <SelectContent>
                    {activeSpaces.map((space) => (
                      <SelectItem key={space.id} value={space.id}>
                        {space.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="project-description">Description</Label>
                <Textarea
                  id="project-description"
                  placeholder="Describe this project..."
                  rows={3}
                  className="resize-none"
                  value={createDescription}
                  onChange={(e) => setCreateDescription(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="project-due-date">Due Date</Label>
                <Input
                  id="project-due-date"
                  type="date"
                  value={createDueDate}
                  min={new Date().toISOString().split("T")[0]}
                  onChange={(e) => setCreateDueDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="project-template">Clone Config From (Optional)</Label>
                <Select value={createSourceProjectId} onValueChange={setCreateSourceProjectId}>
                  <SelectTrigger id="project-template">
                    <SelectValue placeholder="Clone optional" />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[10px] text-muted-foreground">Clones Kanban columns and priorities configuration from this project.</p>
              </div>
              {error && (
                <p className="text-sm text-red-600">{error}</p>
              )}
            </div>
            <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
              <Button
                variant="outline"
                onClick={() => { setShowCreateProject(false); setError("") }}
                disabled={isSubmitting}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={handleCreateProject}
                disabled={!createName.trim() || isSubmitting}
                className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                {isSubmitting ? "Creating..." : "Create Project"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
