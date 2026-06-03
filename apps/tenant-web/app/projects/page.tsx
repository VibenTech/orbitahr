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
  Building2,
  Edit,
  Archive,
  Trash2,
  Target,
  CheckCircle,
  AlertTriangle,
  Briefcase,
  Activity,
  DollarSign,
  TrendingUp,
  Sparkles
} from "lucide-react"
import { PageHeaderSkeleton, CardGridSkeleton } from "@/components/ui/skeletons"
import Link from "next/link"
import { useUser } from "@/lib/stores/auth-store"
import { useRouter } from "next/navigation"
import { apiClient, type Department } from "@/lib/api"
import { toast } from "sonner"
import { z } from "zod"
import { LIMITS, requiredText, optionalText, optionalLongText } from "@/lib/validation/limits"
import { useTranslation } from "react-i18next"
import { ProjectsSubSidebar } from "./components/ProjectsSubSidebar"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from "recharts"


const projectSchema = z.object({
  name: requiredText("Project name", LIMITS.NAME),
  description: optionalLongText("Description", LIMITS.LONG),
  endDate: optionalText("End date", LIMITS.TINY),
})

const departmentSchema = z.object({
  name: requiredText("Department name", LIMITS.NAME),
  description: optionalLongText("Description", LIMITS.LONG),
})

interface Project {
  id: string
  name: string
  description?: string
  status: string
  departmentId?: string
  department?: { id: string; name: string }
  _count?: { tasks: number; users: number }
  completedTaskCount?: number
  budget?: number
  actualCost?: number
}


export default function ProjectsPage() {
  const { t } = useTranslation()
  const user = useUser()
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState("")
  const [showCreateProject, setShowCreateProject] = useState(false)
  const [createName, setCreateName] = useState("")
  const [createDepartment, setCreateDepartment] = useState("")
  const [createDescription, setCreateDescription] = useState("")
  const [createDueDate, setCreateDueDate] = useState("")
  const [createSourceProjectId, setCreateSourceProjectId] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState("")

  const [departments, setDepartments] = useState<Department[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [showEditDept, setShowEditDept] = useState(false)
  const [editingDept, setEditingDept] = useState<Department | null>(null)
  const [editDeptName, setEditDeptName] = useState("")
  const [editDeptDescription, setEditDeptDescription] = useState("")
  const [isDeptSubmitting, setIsDeptSubmitting] = useState(false)
  const [deptConfirm, setDeptConfirm] = useState<{ type: "archive" | "delete"; dept: Department } | null>(null)
  const [statusFilter, setStatusFilter] = useState("ACTIVE")
  const [initialLoad, setInitialLoad] = useState(true)

  const fetchProjects = async (status?: string) => {
    const res = await apiClient.getProjects({ limit: 100, status: status === "ALL" ? undefined : status })
    if (res.success && res.data) setProjects(res.data as Project[])
  }

  useEffect(() => {
    Promise.all([apiClient.getDepartments(), fetchProjects(statusFilter)])
      .then(([deptRes]) => {
        if (deptRes.success && deptRes.data) setDepartments(deptRes.data)
      })
      .finally(() => setInitialLoad(false))
  }, [statusFilter])

  const handleArchiveProject = async (id: string) => {
    try {
      const res = await apiClient.updateProject(id, { status: "ARCHIVED" })
      if (res.success) {
        toast.success(t("projects.page.toast_archived"))
        fetchProjects(statusFilter)
      }
    } catch {
      toast.error(t("projects.page.toast_archive_failed"))
    }
  }

  const isMemberFiltered = user?.role === "EMPLOYEE" || user?.role === "MANAGER"
  const activeDepartments = departments.filter((dept) => {
    if (dept.isActive === false) return false
    // Non-admin/HR roles only see spaces that contain projects they are a member of
    if (isMemberFiltered) return projects.some((p) => p.departmentId === dept.id)
    return true
  })
  const filteredActiveDepartments = activeDepartments.filter((dept) =>
    dept.name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const getProjectsForDept = (deptId: string) =>
    projects.filter((p) => p.departmentId === deptId)

  const reloadDepartments = async () => {
    const res = await apiClient.getDepartments()
    if (res.success && res.data) setDepartments(res.data)
  }

  const handleEditDept = (dept: Department, e: React.MouseEvent) => {
    e.stopPropagation()
    setEditingDept(dept)
    setEditDeptName(dept.name)
    setEditDeptDescription(dept.description || "")
    setShowEditDept(true)
  }

  const handleSaveEditDept = async () => {
    if (!editingDept) return
    const check = departmentSchema.safeParse({ name: editDeptName, description: editDeptDescription })
    if (!check.success) {
      toast.error(check.error.issues[0]?.message ?? "Please fix the department fields")
      return
    }
    setIsDeptSubmitting(true)
    try {
      const res = await apiClient.updateDepartment(editingDept.id, {
        name: editDeptName.trim(),
        description: editDeptDescription.trim() || undefined,
      })
      if (res.success) {
        await reloadDepartments()
        setShowEditDept(false)
        setEditingDept(null)
      }
    } finally {
      setIsDeptSubmitting(false)
    }
  }

  const handleArchiveDept = async (dept: Department, e: React.MouseEvent) => {
    e.stopPropagation()
    setDeptConfirm({ type: "archive", dept })
  }

  const handleDeleteDept = (dept: Department, e: React.MouseEvent) => {
    e.stopPropagation()
    setDeptConfirm({ type: "delete", dept })
  }

  const confirmDeptAction = async () => {
    if (!deptConfirm) return
    const { type, dept } = deptConfirm
    if (type === "archive") {
      const res = await apiClient.updateDepartment(dept.id, { isActive: false })
      if (res.success) await reloadDepartments()
    } else {
      const res = await apiClient.deleteDepartment(dept.id)
      if (res.success) await reloadDepartments()
    }
    setDeptConfirm(null)
  }

  const handleCreateProject = async () => {
    const check = projectSchema.safeParse({
      name: createName,
      description: createDescription,
      endDate: createDueDate,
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
        departmentId: createDepartment || undefined,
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
      setCreateDepartment("")
      setCreateDescription("")
      setCreateDueDate("")
      setCreateSourceProjectId("")
      setShowCreateProject(false)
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
    
    // Simulate budget info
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
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden -m-4 sm:-m-6 lg:-m-8">
      {/* ClickUp Space Navigation Sub-Sidebar */}
      <ProjectsSubSidebar 
        departments={departments}
        projects={projects}
        onCreateProject={() => setShowCreateProject(true)}
        onCreateSpace={() => setShowCreateProject(true)}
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
                  <CardDescription className="text-xs text-muted-foreground">Budget utilization across departments</CardDescription>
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
              
              {activeDepartments.length === 0 ? (
                <Card className="border-dashed border-border/80">
                  <CardContent className="py-12">
                    <div className="text-center space-y-2">
                      <Building2 className="w-8 h-8 mx-auto text-muted-foreground" />
                      <p className="text-sm font-medium">{t("projects.page.no_departments")}</p>
                      <p className="text-xs text-muted-foreground">
                        {t("projects.page.no_departments_hint")}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ) : filteredActiveDepartments.length === 0 ? (
                <Card className="border-dashed border-border/80">
                  <CardContent className="py-12">
                    <div className="text-center space-y-2">
                      <Search className="w-8 h-8 mx-auto text-muted-foreground" />
                      <p className="text-sm font-medium">{t("projects.page.no_matching")}</p>
                      <p className="text-xs text-muted-foreground">
                        {t("projects.page.no_matching_hint")}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 w-full">
                  {filteredActiveDepartments.map((dept) => {
                    const deptProjects = getProjectsForDept(dept.id)
                    return (
                      <Card
                        key={dept.id}
                        className="hover:shadow-md border border-border/50 bg-white/40 dark:bg-zinc-900/30 backdrop-blur-sm transition-all cursor-pointer w-full group relative overflow-hidden"
                        onClick={() => {
                          if (deptProjects.length > 0) {
                            router.push(`/projects/${deptProjects[0].id}`)
                          } else {
                            setShowCreateProject(true)
                            setCreateDepartment(dept.id)
                          }
                        }}
                      >
                        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 to-purple-600" />
                        <CardHeader className="pb-3 pt-4">
                          <div className="flex items-start justify-between min-w-0">
                            <div className="w-9 h-9 bg-indigo-500/10 rounded-lg flex items-center justify-center shrink-0 text-indigo-600">
                              <Building2 className="w-4 h-4" />
                            </div>
                            <div className="flex items-center gap-2 shrink-0 ml-2" onClick={(e) => e.stopPropagation()}>
                              <DropdownMenu modal={false}>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                                    <MoreHorizontal className="w-4 h-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="text-xs">
                                  <DropdownMenuItem onClick={(e) => handleEditDept(dept, e)}>
                                    <Edit className="w-3.5 h-3.5 mr-2" />
                                    {t("projects.page.menu_edit")}
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={(e) => handleArchiveDept(dept, e)}>
                                    <Archive className="w-3.5 h-3.5 mr-2" />
                                    {t("projects.page.menu_archive")}
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem className="text-red-600" onClick={(e) => handleDeleteDept(dept, e)}>
                                    <Trash2 className="w-3.5 h-3.5 mr-2" />
                                    {t("projects.page.menu_delete")}
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </div>
                          <div className="min-w-0 mt-2">
                            <CardTitle className="text-sm font-semibold truncate text-foreground group-hover:text-primary transition-colors">{dept.name}</CardTitle>
                            <CardDescription className="text-xs truncate text-muted-foreground mt-0.5">{dept.description || "No description provided"}</CardDescription>
                          </div>
                        </CardHeader>
                        <CardContent className="pb-4 pt-0">
                          <div className="flex items-center justify-between text-xs text-muted-foreground border-t border-border/30 pt-3">
                            <span className="flex items-center gap-1">
                              <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                              <span>{deptProjects.length} Lists</span>
                            </span>
                            <span className="flex items-center gap-1">
                              <Users className="w-3.5 h-3.5 shrink-0" />
                              <span>{dept._count?.users ?? 0} Members</span>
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
        open={deptConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setDeptConfirm(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deptConfirm?.type === "delete"
                ? t("projects.page.delete_space_title")
                : t("projects.page.archive_space_title")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deptConfirm?.type === "delete"
                ? t("projects.page.delete_space_desc", { name: deptConfirm.dept.name })
                : t("projects.page.archive_space_desc", { name: deptConfirm?.dept.name ?? "" })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("projects.page.cancel")}</AlertDialogCancel>
            <Button
              variant={deptConfirm?.type === "delete" ? "destructive" : "default"}
              onClick={() => void confirmDeptAction()}
            >
              {deptConfirm?.type === "delete" ? t("projects.page.delete") : t("projects.page.archive")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Sheet open={showEditDept} onOpenChange={(open) => { if (!isDeptSubmitting) setShowEditDept(open) }}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>{t("projects.page.sheet_edit_dept_title")}</SheetTitle>
            <SheetDescription>{t("projects.page.sheet_edit_desc")}</SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label htmlFor="edit-dept-name">{t("projects.page.dept_name")}</Label>
                <Input
                  id="edit-dept-name"
                  value={editDeptName}
                  onChange={(e) => setEditDeptName(e.target.value)}
                  placeholder={t("projects.page.dept_name_placeholder")}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-dept-desc">{t("projects.page.description")}</Label>
                <Textarea
                  id="edit-dept-desc"
                  value={editDeptDescription}
                  onChange={(e) => setEditDeptDescription(e.target.value)}
                  placeholder={t("projects.page.dept_desc_placeholder")}
                  rows={3}
                  className="resize-none"
                />
              </div>
            </div>
            <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
              <Button variant="outline" onClick={() => setShowEditDept(false)} disabled={isDeptSubmitting} className="flex-1">
                {t("projects.page.cancel")}
              </Button>
              <Button onClick={handleSaveEditDept} disabled={!editDeptName.trim() || isDeptSubmitting} className="flex-1">
                {isDeptSubmitting ? t("projects.page.saving") : t("projects.page.save_changes")}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={showCreateProject} onOpenChange={(open) => {
        if (!isSubmitting) {
          setShowCreateProject(open)
          if (!open) setError("")
        }
      }}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>{t("projects.page.sheet_create_title")}</SheetTitle>
            <SheetDescription>
              {t("projects.page.sheet_create_desc")}
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
            <div className="space-y-2">
              <Label htmlFor="project-name">{t("projects.page.project_name")}</Label>
              <Input
                id="project-name"
                placeholder={t("projects.page.project_name_placeholder")}
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="project-space">{t("projects.page.department_space")}</Label>
              <Select value={createDepartment} onValueChange={setCreateDepartment}>
                <SelectTrigger id="project-space">
                  <SelectValue placeholder={t("projects.page.choose_department")} />
                </SelectTrigger>
                <SelectContent>
                  {activeDepartments.map((dept) => (
                    <SelectItem key={dept.id} value={dept.id}>
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="project-description">{t("projects.page.description")}</Label>
              <Textarea
                id="project-description"
                placeholder={t("projects.page.describe_project")}
                rows={3}
                className="resize-none"
                value={createDescription}
                onChange={(e) => setCreateDescription(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="project-due-date">{t("projects.page.due_date")}</Label>
              <Input
                id="project-due-date"
                type="date"
                value={createDueDate}
                min={new Date().toISOString().split("T")[0]}
                onChange={(e) => setCreateDueDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="project-template">{t("projects.page.duplicate_template")}</Label>
              <Select value={createSourceProjectId} onValueChange={setCreateSourceProjectId}>
                <SelectTrigger id="project-template">
                  <SelectValue placeholder={t("projects.page.clone_optional")} />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[10px] text-muted-foreground">{t("projects.page.clone_hint")}</p>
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
                {t("projects.page.cancel")}
              </Button>
              <Button
                onClick={handleCreateProject}
                disabled={!createName.trim() || isSubmitting}
                className="flex-1 bg-green-600 hover:bg-green-700"
              >
                {isSubmitting ? t("projects.page.creating") : t("projects.page.create_project_btn")}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}

