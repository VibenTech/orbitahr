"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DetailPageSkeleton } from "@/components/ui/skeletons"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { apiClient } from "@/lib/api"
import { useProjectTasks, useTaskStream } from "@/lib/hooks/use-tasks"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { ArrowLeft, Calendar, Edit, FolderOpen, Loader2, Target, Trash2, UserPlus, Users, Sparkles, Activity, LayoutDashboard, ListTodo, Table, Kanban, Clock, Layers, Network, Settings } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { use, useMemo, useState } from "react"
import { CalendarTab } from "./components/CalendarTab"
import { KanbanTab } from "./components/KanbanTab"
import { ListViewTab } from "./components/ListViewTab"
import { OverviewTab } from "./components/OverviewTab"
import { ProjectSettingsTab } from "./components/ProjectSettingsTab"
import { TableViewTab } from "./components/TableViewTab"
import { TimelineViewTab } from "./components/TimelineViewTab"
import { SprintBoardViewTab } from "./components/SprintBoardViewTab"
import { WorkloadViewTab } from "./components/WorkloadViewTab"
import { MindMapViewTab } from "./components/MindMapViewTab"
import { AiAssistantPanel } from "./components/AiAssistantPanel"
import { ProjectsSubSidebar } from "../components/ProjectsSubSidebar"
import { format, parseISO, isValid } from "date-fns"
import { useTranslation } from "react-i18next"


const STATUS_COLOR: Record<string, string> = {
  PLANNING: "bg-gray-100 text-gray-800 border-gray-200",
  ACTIVE: "bg-blue-100 text-blue-800 border-blue-200",
  ON_HOLD: "bg-yellow-100 text-yellow-800 border-yellow-200",
  COMPLETED: "bg-green-100 text-green-800 border-green-200",
  CANCELLED: "bg-red-100 text-red-800 border-red-200",
  ARCHIVED: "bg-zinc-100 text-zinc-800 border-zinc-200",
}

/** Safe YYYY-MM-DD for `<input type="date">` and display — avoids slicing invalid/non-ISO strings. */
function toIsoDateOnlyInput(isoLike: unknown): string {
  if (!isoLike || typeof isoLike !== "string") return ""
  try {
    const d = parseISO(isoLike)
    return isValid(d) ? format(d, "yyyy-MM-dd") : ""
  } catch {
    return ""
  }
}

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

export default function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { t } = useTranslation()
  const { id } = use(params)
  const router = useRouter()
  const queryClient = useQueryClient()
  const currentUser = useUser()
  const hasPermission = useHasPermission()
  const canManageColumns = hasPermission("projects:edit")
  const [selectedView, setSelectedView] = useState("overview")
  const [aiOpen, setAiOpen] = useState(false)

  // Fetch spaces & projects for the sub-sidebar navigation
  const { data: spaces = [], refetch: refetchSpaces } = useQuery({
    queryKey: ["spaces"],
    queryFn: async () => {
      const res = await apiClient.getSpaces()
      return res.success ? (res.data || []) : []
    }
  })

  const { data: projects = [] } = useQuery({
    queryKey: ["projects"],
    queryFn: async () => {
      const res = await apiClient.getProjects({ limit: 100 })
      return res.success ? (res.data || []) : []
    }
  })

  // Edit dialog state
  const [showEditProject, setShowEditProject] = useState(false)
  const [editName, setEditName] = useState("")
  const [editDescription, setEditDescription] = useState("")
  const [editStatus, setEditStatus] = useState("")
  const [editStartDate, setEditStartDate] = useState("")
  const [editEndDate, setEditEndDate] = useState("")
  const [editError, setEditError] = useState("")

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [showManageMembers, setShowManageMembers] = useState(false)
  const [memberError, setMemberError] = useState("")
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([])
  const [guestEmail, setGuestEmail] = useState("")
  const [guestRole, setGuestRole] = useState("VIEWER")
  const [isInvitingGuest, setIsInvitingGuest] = useState(false)

  const handleInviteGuestInSheet = async () => {
    if (!guestEmail.trim()) return
    setIsInvitingGuest(true)
    setMemberError("")
    try {
      const res = await apiClient.inviteProjectGuest(id, guestEmail.trim(), guestRole)
      if (res.success) {
        toast.success("Guest invitation email sent successfully")
        setGuestEmail("")
        setGuestRole("VIEWER")
        queryClient.invalidateQueries({ queryKey: ["project", id] })
        queryClient.invalidateQueries({ queryKey: ["project-settings-details", id] })
      } else {
        setMemberError(res.message || "Failed to send guest invitation")
      }
    } catch (err) {
      setMemberError(err instanceof Error ? err.message : "Failed to send guest invitation")
    } finally {
      setIsInvitingGuest(false)
    }
  }

  // ── Fetch project ──────────────────────────────────────────────────────────
  const {
    data: project,
    isLoading,
    error: projectError,
  } = useQuery({
    queryKey: ["project", id],
    queryFn: async () => {
      const res = await apiClient.getProject(id)
      if (!res.success) throw new Error(res.message || "Project not found")
      return res.data as any
    },
    enabled: !!id,
  })

  // ── Fetch tasks (real-time via SSE) ────────────────────────────────────────
  const { data: tasks = [], isLoading: tasksLoading } = useProjectTasks(id)
  useTaskStream(id) // subscribe to SSE updates

  // ── Mutations ──────────────────────────────────────────────────────────────
  const updateProjectMutation = useMutation({
    mutationFn: (data: any) => apiClient.updateProject(id, data),
    onSuccess: (res) => {
      if (!res.success) { setEditError(res.message || "Failed to save"); return }
      queryClient.invalidateQueries({ queryKey: ["project", id] })
      setShowEditProject(false)
    },
    onError: (err: Error) => setEditError(err.message || "Failed to save"),
  })

  const deleteProjectMutation = useMutation({
    mutationFn: () => apiClient.deleteProject(id),
    onSuccess: () => router.push("/projects"),
  })

  const { data: employees = [], isLoading: employeesLoading } = useQuery({
    queryKey: ["project-member-candidates", id],
    queryFn: async () => {
      const res = await apiClient.getEmployees({ limit: 500, isActive: true })
      if (!res.success) throw new Error(res.message || "Failed to fetch employees")
      return res.data || []
    },
    enabled: showManageMembers,
  })

  const addMembersMutation = useMutation({
    mutationFn: async (userIds: string[]) => {
      const results = await Promise.all(
        userIds.map((userId) => apiClient.addProjectMember(id, { userId, role: "MEMBER" })),
      )
      const firstError = results.find((r) => !r.success)
      if (firstError) throw new Error(firstError.message || "Failed to add one or more members")
      return results
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project", id] })
      setSelectedMemberIds([])
      setMemberError("")
    },
    onError: (err: Error) => setMemberError(err.message || "Failed to add members"),
  })

  const removeMemberMutation = useMutation({
    mutationFn: async (userId: string) => {
      const res = await apiClient.removeProjectMember(id, userId)
      if (!res.success) throw new Error(res.message || "Failed to remove member")
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project", id] })
      setMemberError("")
    },
    onError: (err: Error) => setMemberError(err.message || "Failed to remove member"),
  })

  // ── Helpers ────────────────────────────────────────────────────────────────
  const resetEditFieldsFromProject = () => {
    if (!project) return
    setEditName(project.name)
    setEditDescription(project.description ?? "")
    setEditStatus(project.status)
    setEditStartDate(toIsoDateOnlyInput(project.startDate))
    setEditEndDate(toIsoDateOnlyInput(project.endDate))
    setEditError("")
  }

  const openEditDialog = () => {
    if (!project) return
    resetEditFieldsFromProject()
    setShowEditProject(true)
  }

  const handleSaveProject = () => {
    if (!editName.trim()) return
    setEditError("")
    updateProjectMutation.mutate({
      name: editName.trim(),
      description: editDescription.trim() || undefined,
      status: editStatus,
      startDate: editStartDate || undefined,
      endDate: editEndDate || undefined,
    })
  }

  // ── Derived display values ─────────────────────────────────────────────────
  const displayStatus = project
    ? t(`projects.detail.status.${project.status}`, { defaultValue: project.status })
    : ""
  const statusColor = STATUS_COLOR[project?.status ?? ""] ?? "bg-gray-100 text-gray-800 border-gray-200"
  const totalTasks = tasks.length
  const completedTasks = tasks.filter((t: any) => t.status === "COMPLETED").length
  const overdueTasks = tasks.filter(
    (t: any) => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== "COMPLETED",
  ).length
  const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0
  const teamMembers: any[] = project?.users ?? []
  const projectAssignees = teamMembers.map((member: any) => ({
    id: member.user.id,
    name: `${member.user.firstName} ${member.user.lastName}`.trim(),
  }))
  const existingMemberIds = useMemo(() => new Set(teamMembers.map((m: any) => m.user.id)), [teamMembers])
  const availableMemberCandidates = useMemo(
    () => employees.filter((emp: any) => !existingMemberIds.has(emp.id)),
    [employees, existingMemberIds],
  )

  // ── Loading / error states ─────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="py-2">
        <DetailPageSkeleton />
      </div>
    )
  }

  if (projectError || !project) {
    return (
      <div className="flex items-center justify-center h-64 text-destructive">
        {projectError?.message ?? t("projects.detail.not_found")}
      </div>
    )
  }

  const availableTabs = canManageColumns
    ? ["overview", "list", "table", "kanban", "calendar", "timeline", "sprint", "workload", "mindmap", "settings"]
    : ["overview", "list", "table", "kanban", "calendar", "timeline", "sprint", "workload", "mindmap"]

  const getTabDisplayText = (v: string) =>
    ({
      overview: t("projects.detail.tab_overview"),
      list: t("projects.detail.tab_list"),
      table: "Table",
      kanban: t("projects.detail.tab_kanban"),
      calendar: t("projects.detail.tab_calendar"),
      timeline: "Timeline",
      sprint: "Sprint Board",
      workload: "Workload",
      mindmap: "Mind Map",
      settings: t("projects.detail.tab_settings"),
    }[v] ?? v)

  const getTabIcon = (v: string) => {
    switch (v) {
      case "overview":
        return <LayoutDashboard className="w-4 h-4" />
      case "list":
        return <ListTodo className="w-4 h-4" />
      case "table":
        return <Table className="w-4 h-4" />
      case "kanban":
        return <Kanban className="w-4 h-4" />
      case "calendar":
        return <Calendar className="w-4 h-4" />
      case "timeline":
        return <Clock className="w-4 h-4" />
      case "sprint":
        return <Layers className="w-4 h-4" />
      case "workload":
        return <Users className="w-4 h-4" />
      case "mindmap":
        return <Network className="w-4 h-4" />
      case "settings":
        return <Settings className="w-4 h-4" />
      default:
        return null
    }
  }

  const hideProjectHeader = selectedView !== "overview"

  return (
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden w-full">
      {/* Space Sub-Sidebar */}
      <ProjectsSubSidebar 
        spaces={spaces}
        projects={projects}
        onCreateProject={() => router.push("/projects")}
        onSpaceCreated={refetchSpaces}
      />

      <div className="flex-1 flex flex-col h-full bg-background overflow-hidden relative">
        <div className="flex-1 p-6 overflow-y-auto space-y-6">

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className={`container mx-auto px-6 ${hideProjectHeader ? "py-3" : "py-6"}`}>
          {/* Breadcrumb — always visible */}
          <div className={`flex items-center justify-between gap-4 text-sm text-gray-600 min-w-0 overflow-hidden ${hideProjectHeader ? "" : "mb-4"}`}>
            <div className="flex items-center gap-2 min-w-0 overflow-hidden">
              <Button asChild variant="ghost" size="sm" className="h-8 px-2 hover:bg-gray-100 flex-shrink-0">
                <Link href="/projects">
                  <ArrowLeft className="w-4 h-4 mr-1" />
                  <span className="hidden sm:inline">{t("projects.detail.breadcrumb_projects")}</span>
                </Link>
              </Button>
              <span className="text-gray-400 flex-shrink-0">/</span>
              <div className="flex items-center gap-2 text-primary min-w-0">
                <FolderOpen className="w-4 h-4 flex-shrink-0" style={{ color: COLOR_MAP[project.space?.color || "indigo"] || project.space?.color }} />
                <span className="font-medium truncate">{project.space?.name ?? "—"}</span>
              </div>
              <span className="text-gray-400 flex-shrink-0">/</span>
              <span className="font-medium text-gray-900 truncate">{project.name}</span>
              {hideProjectHeader && (
                <>
                  <span className="text-gray-400 flex-shrink-0">/</span>
                  <span className="font-semibold text-primary truncate flex items-center gap-1.5 shrink-0">
                    {getTabIcon(selectedView)}
                    {getTabDisplayText(selectedView)}
                  </span>
                </>
              )}
            </div>

            {/* Quick Actions (shown when main header is hidden to keep them accessible) */}
            {hideProjectHeader && (
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setAiOpen(prev => !prev)} 
                  className="h-8 bg-primary/10 hover:bg-primary/20 border-primary/20 text-primary font-semibold gap-1.5 shadow-sm px-3 text-xs cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" /> 
                  <span className="hidden md:inline">Ask AI</span>
                </Button>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setShowManageMembers(true)}
                  className="h-8 px-2 md:px-3 text-xs cursor-pointer"
                  title={t("projects.detail.members_btn")}
                >
                  <UserPlus className="w-3.5 h-3.5 md:mr-1.5" /> 
                  <span className="hidden md:inline">{t("projects.detail.members_btn")}</span>
                </Button>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={openEditDialog}
                  className="h-8 px-2 md:px-3 text-xs cursor-pointer"
                  title={t("projects.detail.edit_btn")}
                >
                  <Edit className="w-3.5 h-3.5 md:mr-1.5" /> 
                  <span className="hidden md:inline">{t("projects.detail.edit_btn")}</span>
                </Button>
              </div>
            )}
          </div>

          {/* Project header — hidden on kanban / list */}
          {!hideProjectHeader && (
            <div className="flex flex-col lg:flex-row gap-6 items-start lg:items-center justify-between">
              <div className="flex-1 min-w-0">
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 break-words mb-2">
                  {project.name}
                </h1>
                <p className="text-sm sm:text-base text-gray-600 mb-4 break-words">
                  {project.description ?? t("projects.detail.no_description")}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <Badge className={`${statusColor} border text-xs sm:text-sm`}>{displayStatus}</Badge>
                  {Boolean(toIsoDateOnlyInput(project.startDate)) && (
                    <div className="flex items-center gap-1 text-xs sm:text-sm text-gray-600">
                      <Calendar className="w-3 h-3" />
                      {toIsoDateOnlyInput(project.startDate)}
                      {Boolean(toIsoDateOnlyInput(project.endDate)) && ` → ${toIsoDateOnlyInput(project.endDate)}`}
                    </div>
                  )}
                  <div className="flex items-center gap-1 text-xs sm:text-sm text-gray-600">
                    <Users className="w-3 h-3" />
                    {t("projects.detail.members_count", { count: teamMembers.length })}
                  </div>
                  <div className="flex items-center gap-1 text-xs sm:text-sm text-gray-600">
                    <Target className="w-3 h-3" />
                    {t("projects.detail.progress_complete", { percent: progress })}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                <Button variant="outline" size="sm" onClick={() => setAiOpen(prev => !prev)} className="bg-primary/10 hover:bg-primary/20 border-primary/20 text-primary font-semibold gap-1.5 shadow-sm">
                  <Sparkles className="w-3.5 h-3.5" /> Ask AI
                </Button>
                <Button variant="outline" size="sm" onClick={() => setShowManageMembers(true)}>
                  <UserPlus className="w-4 h-4 mr-2" /> {t("projects.detail.members_btn")}
                </Button>
                <Button variant="outline" size="sm" onClick={openEditDialog}>
                  <Edit className="w-4 h-4 mr-2" /> {t("projects.detail.edit_btn")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-red-200 text-red-600 hover:bg-red-50"
                  onClick={() => setShowDeleteConfirm(true)}
                >
                  <Trash2 className="w-4 h-4 mr-2" /> {t("projects.detail.delete_btn")}
                </Button>
              </div>

            </div>
          )}
        </div>
      </div>

      {/* ── Tabs ───────────────────────────────────────────────────────────── */}
      <div className="py-2">
        <Tabs value={selectedView} onValueChange={setSelectedView} className="space-y-6">
          <div className="hidden sm:block overflow-x-auto scrollbar-none pb-1.5">
            <TabsList className="flex items-center justify-start bg-muted/40 p-1 rounded-xl h-auto gap-1.5 min-w-max border border-border/40">
              {availableTabs.map((v) => (
                <TabsTrigger
                  key={v}
                  value={v}
                  className="rounded-xl px-4 py-2.5 text-sm font-medium gap-2 transition-all flex items-center shrink-0 cursor-pointer data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:font-bold data-[state=active]:shadow-sm hover:bg-primary/5 hover:text-foreground data-[state=inactive]:text-muted-foreground"
                >
                  {getTabIcon(v)}
                  {getTabDisplayText(v)}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <div className="sm:hidden">
            <Select value={selectedView} onValueChange={setSelectedView}>
              <SelectTrigger className="w-full">
                <SelectValue>{getTabDisplayText(selectedView)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {availableTabs.map((v) => (
                  <SelectItem key={v} value={v}>{getTabDisplayText(v)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <TabsContent value="overview">
            <OverviewTab
              project={project}
              tasks={tasks}
              teamMembers={teamMembers}
              progress={progress}
              totalTasks={totalTasks}
              completedTasks={completedTasks}
              overdueTasks={overdueTasks}
            />
          </TabsContent>

          <TabsContent value="kanban">
            <KanbanTab
              projectId={id}
              tasks={tasks}
              tasksLoading={tasksLoading}
              availableAssignees={projectAssignees}
              kanbanColumns={project?.kanbanColumns ?? []}
              taskPriorities={project?.taskPriorities ?? []}
              canManageColumns={canManageColumns}
            />
          </TabsContent>

          <TabsContent value="list">
            <ListViewTab
              projectId={id}
              tasks={tasks}
              tasksLoading={tasksLoading}
              availableAssignees={projectAssignees}
              kanbanColumns={project?.kanbanColumns ?? []}
              taskPriorities={project?.taskPriorities ?? []}
            />
          </TabsContent>

          <TabsContent value="calendar">
            <CalendarTab
              tasks={tasks}
              projectId={id}
              availableAssignees={projectAssignees}
              availableStatuses={project?.kanbanColumns ?? []}
              taskPriorities={project?.taskPriorities ?? []}
            />
          </TabsContent>

          <TabsContent value="table">
            <TableViewTab
              projectId={id}
              tasks={tasks}
              availableAssignees={projectAssignees}
              kanbanColumns={project?.kanbanColumns ?? []}
              taskPriorities={project?.taskPriorities ?? []}
            />
          </TabsContent>

          <TabsContent value="timeline">
            <TimelineViewTab tasks={tasks} />
          </TabsContent>

          <TabsContent value="sprint">
            <SprintBoardViewTab tasks={tasks} />
          </TabsContent>

          <TabsContent value="workload">
            <WorkloadViewTab tasks={tasks} availableAssignees={projectAssignees} />
          </TabsContent>

          <TabsContent value="mindmap">
            <MindMapViewTab tasks={tasks} projectName={project.name} />
          </TabsContent>

          {canManageColumns && (
            <TabsContent value="settings">
              <ProjectSettingsTab
                projectId={id}
                kanbanColumns={project?.kanbanColumns ?? []}
                taskPriorities={project?.taskPriorities ?? []}
              />
            </TabsContent>
          )}
        </Tabs>
      </div>

      {/* Floating Ask AI Side Panel */}
      <AiAssistantPanel 
        isOpen={aiOpen} 
        onClose={() => setAiOpen(false)} 
        project={project} 
        tasks={tasks} 
      />


      <Sheet
        open={showEditProject}
        onOpenChange={(open) => {
          if (!updateProjectMutation.isPending) {
            if (!open) {
              resetEditFieldsFromProject()
            }
            setShowEditProject(open)
          }
        }}
      >
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>Edit Project</SheetTitle>
            <SheetDescription>Update the details for this project.</SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
            <div className="space-y-2">
              <Label htmlFor="edit-name">Project Name</Label>
              <Input id="edit-name" value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-description">Description</Label>
              <Textarea
                id="edit-description"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                rows={3}
                className="resize-none"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-status">Status</Label>
              <Select value={editStatus} onValueChange={setEditStatus}>
                <SelectTrigger id="edit-status"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="PLANNING">Planning</SelectItem>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="ON_HOLD">On Hold</SelectItem>
                  <SelectItem value="COMPLETED">Completed</SelectItem>
                  <SelectItem value="CANCELLED">Cancelled</SelectItem>
                  <SelectItem value="ARCHIVED">Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-start">Start Date</Label>
                <Input id="edit-start" type="date" value={editStartDate} onChange={(e) => setEditStartDate(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-end">End Date</Label>
                <Input id="edit-end" type="date" value={editEndDate} onChange={(e) => setEditEndDate(e.target.value)} />
              </div>
            </div>
            {editError && <p className="text-sm text-red-600">{editError}</p>}
            </div>
            <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
              <Button
                variant="outline"
                type="button"
                onClick={() => {
                  resetEditFieldsFromProject()
                  setShowEditProject(false)
                }}
                disabled={updateProjectMutation.isPending}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button onClick={handleSaveProject} disabled={!editName.trim() || updateProjectMutation.isPending} className="flex-1">
                {updateProjectMutation.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving…</> : "Save changes"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <Sheet
        open={showManageMembers}
        onOpenChange={(o) => {
          if (!addMembersMutation.isPending && !removeMemberMutation.isPending) {
            setShowManageMembers(o)
            if (!o) {
              setSelectedMemberIds([])
              setMemberError("")
            }
          }
        }}
      >
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-xl">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>Manage Project Members</SheetTitle>
            <SheetDescription>
              Add members to this project so they can be assigned to tasks.
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            <div className="space-y-2">
              <Label>Current Members ({teamMembers.length})</Label>
              {teamMembers.length === 0 ? (
                <p className="text-sm text-muted-foreground">No members in this project yet.</p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {teamMembers.map((member: any) => (
                    <div key={member.user.id} className="flex items-center justify-between rounded-md border px-3 py-2">
                      <div>
                        <p className="text-sm font-medium">
                          {member.user.firstName} {member.user.lastName}
                        </p>
                        <p className="text-xs text-muted-foreground">{member.user.email}</p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => removeMemberMutation.mutate(member.user.id)}
                        disabled={removeMemberMutation.isPending}
                      >
                        Remove
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label>Add Members</Label>
              {employeesLoading ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading employees...
                </div>
              ) : availableMemberCandidates.length === 0 ? (
                <p className="text-sm text-muted-foreground">No additional active employees available.</p>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                  {availableMemberCandidates.map((emp: any) => {
                    const checked = selectedMemberIds.includes(emp.id)
                    return (
                      <label key={emp.id} className="flex items-center gap-3 rounded-md border px-3 py-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setSelectedMemberIds((prev) =>
                              prev.includes(emp.id) ? prev.filter((id) => id !== emp.id) : [...prev, emp.id],
                            )
                          }}
                        />
                        <div>
                          <p className="text-sm font-medium">
                            {emp.firstName} {emp.lastName}
                          </p>
                          <p className="text-xs text-muted-foreground">{emp.email}</p>
                        </div>
                      </label>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="border-t pt-4 space-y-3">
              <Label className="text-sm font-semibold flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-indigo-500" />
                Invite Guest Collaborator
              </Label>
              <p className="text-xs text-muted-foreground">
                Guests get isolated access to only this project, with no exposure to corporate-wide tools.
              </p>
              <div className="flex gap-2">
                <div className="flex-1">
                  <Input
                    type="email"
                    placeholder="guest@example.com"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    className="h-9"
                  />
                </div>
                <Select value={guestRole} onValueChange={setGuestRole}>
                  <SelectTrigger className="w-32 h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="VIEWER">Viewer</SelectItem>
                    <SelectItem value="COMMENTER">Commenter</SelectItem>
                    <SelectItem value="COLLABORATOR">Collaborator</SelectItem>
                  </SelectContent>
                </Select>
                <Button
                  onClick={handleInviteGuestInSheet}
                  disabled={!guestEmail.trim() || isInvitingGuest}
                  size="sm"
                  className="h-9 bg-primary hover:bg-primary/90 text-primary-foreground shrink-0"
                >
                  {isInvitingGuest ? <Loader2 className="h-4 w-4 animate-spin" /> : "Invite"}
                </Button>
              </div>
            </div>

            {memberError && <p className="text-sm text-red-600">{memberError}</p>}
            </div>
            <div className="flex shrink-0 justify-end gap-2 border-t bg-background px-6 py-4">
              <Button
                variant="outline"
                onClick={() => {
                  setShowManageMembers(false)
                  setSelectedMemberIds([])
                  setMemberError("")
                }}
                disabled={addMembersMutation.isPending || removeMemberMutation.isPending}
              >
                Close
              </Button>
              <Button
                onClick={() => addMembersMutation.mutate(selectedMemberIds)}
                disabled={selectedMemberIds.length === 0 || addMembersMutation.isPending}
              >
                {addMembersMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Adding…
                  </>
                ) : (
                  `Add selected (${selectedMemberIds.length})`
                )}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* ── Delete Confirm Dialog ───────────────────────────────────────────── */}
      <Dialog
        open={showDeleteConfirm}
        onOpenChange={(o) => { if (!deleteProjectMutation.isPending) setShowDeleteConfirm(o) }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Project</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &quot;{project.name}&quot;? This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-3 pt-2">
            <Button variant="outline" onClick={() => setShowDeleteConfirm(false)} disabled={deleteProjectMutation.isPending} className="flex-1">
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => deleteProjectMutation.mutate()} disabled={deleteProjectMutation.isPending} className="flex-1">
              {deleteProjectMutation.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Deleting…</> : "Delete Project"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
        </div>
      </div>
    </div>
  )
}
