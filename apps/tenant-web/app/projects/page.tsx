"use client"

import { useState, useEffect, useMemo } from "react"
import { Button } from "@/components/ui/button"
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
  MoreHorizontal,
  Edit,
  Archive,
  Trash2,
  FolderOpen,
  Users,
  Layers,
  Sparkles,
} from "lucide-react"
import { PageHeaderSkeleton, CardGridSkeleton } from "@/components/ui/skeletons"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { useRouter } from "next/navigation"
import { cn } from "@/lib/utils"
import { apiClient, type Space } from "@/lib/api"
import { toast } from "sonner"
import { z } from "zod"
import { LIMITS, requiredText, optionalLongText } from "@/lib/validation/limits"
import { useTranslation } from "react-i18next"
import { ProjectsSubSidebar } from "./components/ProjectsSubSidebar"
import * as LucideIcons from "lucide-react"

// ── Colour helpers ─────────────────────────────────────────────────────────────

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
  "Layers", "Sparkles", "Target", "Briefcase", "Activity",
  "GraduationCap", "Heart", "Home", "Globe", "Users", "Star", "Settings",
]

function SpaceIcon({ name, color, className }: { name?: string | null; color?: string; className?: string }) {
  const hexColor = color ? (COLOR_MAP[color] || color) : "#6366f1"
  if (!name) return <div className="w-3.5 h-3.5 rounded-full shrink-0 shadow-sm border border-black/10" style={{ backgroundColor: hexColor }} />
  const IconComponent = (LucideIcons as any)[name]
  if (!IconComponent) return <div className="w-3.5 h-3.5 rounded-full shrink-0 shadow-sm border border-black/10" style={{ backgroundColor: hexColor }} />
  return <IconComponent className={className} style={{ color: hexColor }} />
}

// ── Status helpers ─────────────────────────────────────────────────────────────

const STATUS_PILL: Record<string, { fg: string; bg: string; bd: string; label: string }> = {
  PLANNING:  { fg: "#1D4ED8", bg: "#EFF6FF", bd: "#BFDBFE", label: "Planning" },
  ACTIVE:    { fg: "#047857", bg: "#ECFDF5", bd: "#A7F3D0", label: "Active" },
  ON_HOLD:   { fg: "#B45309", bg: "#FFFBEB", bd: "#FDE68A", label: "On Hold" },
  COMPLETED: { fg: "#475569", bg: "#F1F5F9", bd: "#E2E8F0", label: "Completed" },
  CANCELLED: { fg: "#B91C1C", bg: "#FEF2F2", bd: "#FECACA", label: "Cancelled" },
  ARCHIVED:  { fg: "#475569", bg: "#F1F5F9", bd: "#E2E8F0", label: "Archived" },
}

const AVATAR_PALETTE = [
  { bg: "#DBEAFE", fg: "#1D4ED8" },
  { bg: "#ECFDF5", fg: "#047857" },
  { bg: "#FEF3C7", fg: "#B45309" },
  { bg: "#F3E8FF", fg: "#7C3AED" },
  { bg: "#FDF2F8", fg: "#BE185D" },
]

function avatarColor(seed: string) {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0
  return AVATAR_PALETTE[h % AVATAR_PALETTE.length]
}

function initials(firstName: string, lastName: string) {
  return `${(firstName[0] || "").toUpperCase()}${(lastName[0] || "").toUpperCase()}`
}

// ── Validation ─────────────────────────────────────────────────────────────────

const projectSchema = z.object({
  name: requiredText("Project name", LIMITS.NAME),
  description: optionalLongText("Description", LIMITS.LONG),
})

const spaceSchema = z.object({
  name: requiredText("Space name", LIMITS.NAME),
  description: optionalLongText("Description", LIMITS.LONG),
})

// ── Types ──────────────────────────────────────────────────────────────────────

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
  endDate?: string
  users?: Array<{ user: { id: string; firstName: string; lastName: string; email: string } }>
}

// ── Page ───────────────────────────────────────────────────────────────────────

export default function ProjectsPage() {
  const { t } = useTranslation()
  const user = useUser()
  const hasPermission = useHasPermission()
  const router = useRouter()

  const [searchQuery, setSearchQuery] = useState("")
  const [showCreateProject, setShowCreateProject] = useState(false)
  const [createName, setCreateName] = useState("")
  const [createSpace, setCreateSpace] = useState("")
  const [createDescription, setCreateDescription] = useState("")
  const [createDueDate, setCreateDueDate] = useState("")
  const [createSourceProjectId, setCreateSourceProjectId] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState("")

  const [spaces, setSpaces] = useState<Space[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [initialLoad, setInitialLoad] = useState(true)
  const [statusFilter, setStatusFilter] = useState("ALL")

  // Space editing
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

  // ── Derived ────────────────────────────────────────────────────────────────

  const isMemberFiltered = !hasPermission("projects:manage")
  const activeSpaces = spaces.filter((space) => {
    if (space.isActive === false) return false
    if (isMemberFiltered) return projects.some((p) => p.spaceId === space.id)
    return true
  })

  const STATUS_CHIPS = [
    { label: "All", value: "ALL" },
    { label: "Active", value: "ACTIVE" },
    { label: "Planning", value: "PLANNING" },
    { label: "On Hold", value: "ON_HOLD" },
    { label: "Completed", value: "COMPLETED" },
  ]

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      const q = searchQuery.toLowerCase()
      const matchesSearch = !q || p.name.toLowerCase().includes(q) || (p.description || "").toLowerCase().includes(q)
      const matchesStatus = statusFilter === "ALL" || p.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [projects, searchQuery, statusFilter])

  const totalTasks = projects.reduce((a, p) => a + (p._count?.tasks ?? 0), 0)
  const totalCompleted = projects.reduce((a, p) => a + (p.completedTaskCount ?? 0), 0)
  const openTasks = totalTasks - totalCompleted
  const activeProjectCount = projects.filter((p) => p.status === "ACTIVE").length

  // Upcoming deadlines — projects with endDate sorted
  const upcomingDeadlines = useMemo(() =>
    [...projects]
      .filter((p) => p.endDate && p.status !== "COMPLETED" && p.status !== "CANCELLED")
      .sort((a, b) => new Date(a.endDate!).getTime() - new Date(b.endDate!).getTime())
      .slice(0, 5)
  , [projects])

  // ── Handlers ───────────────────────────────────────────────────────────────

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

  const handleArchiveSpace = (space: Space, e: React.MouseEvent) => {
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
      if (res.success) { await reloadSpaces(); toast.success("Space archived") }
      else toast.error(res.message || "Failed to archive space")
    } else {
      const res = await apiClient.deleteSpace(space.id)
      if (res.success) { await reloadSpaces(); toast.success("Space deleted") }
      else toast.error(res.message || "Failed to delete space")
    }
    setSpaceConfirm(null)
  }

  const handleCreateProject = async () => {
    const check = projectSchema.safeParse({ name: createName, description: createDescription })
    if (!check.success) { setError(check.error.issues[0]?.message ?? "Please fix the fields"); return }
    setIsSubmitting(true); setError("")
    try {
      const res = await apiClient.createProject({
        name: createName.trim(),
        description: createDescription.trim() || undefined,
        spaceId: createSpace || undefined,
        endDate: createDueDate || undefined,
        status: "PLANNING",
        sourceProjectId: createSourceProjectId || undefined,
      })
      if (!res.success) { setError(res.message || "Failed to create project"); return }
      fetchProjects(statusFilter)
      setCreateName(""); setCreateSpace(""); setCreateDescription(""); setCreateDueDate(""); setCreateSourceProjectId("")
      setShowCreateProject(false)
      toast.success("Project created successfully")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create project")
    } finally {
      setIsSubmitting(false)
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden w-full">
      <ProjectsSubSidebar
        spaces={spaces}
        projects={projects}
        onCreateProject={() => setShowCreateProject(true)}
        onSpaceCreated={reloadSpaces}
      />

      <div className="flex-1 flex flex-col h-full bg-[#F8FAFC] dark:bg-background overflow-hidden">
        {initialLoad ? (
          <div className="flex-1 p-6 space-y-6 overflow-y-auto">
            <PageHeaderSkeleton />
            <CardGridSkeleton count={6} />
          </div>
        ) : (
          <div className="flex-1 p-6 overflow-y-auto space-y-6">

            {/* ── Header ─────────────────────────────────────────────────── */}
            <div className="flex items-end justify-between gap-4 flex-wrap">
              <div>
                <h1 className="text-[28px] font-bold tracking-tight text-foreground leading-tight">Projects</h1>
                <p className="text-[13.5px] text-muted-foreground mt-1">Every project your team is running, in one place</p>
              </div>
              {hasPermission("projects:create") && (
                <button
                  onClick={() => setShowCreateProject(true)}
                  className="h-9 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13.5px] font-semibold transition-colors shadow-sm flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> New project
                </button>
              )}
            </div>

            {/* ── Stats row ──────────────────────────────────────────────── */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-white dark:bg-card border border-border rounded-xl p-5 shadow-sm">
                <p className="text-[13px] font-medium text-muted-foreground">Total projects</p>
                <p className="text-[26px] font-bold mt-1.5 tabular-nums text-foreground">{projects.length}</p>
                <p className="text-[12px] text-emerald-600 mt-0.5">{activeProjectCount} active</p>
              </div>
              <div className="bg-white dark:bg-card border border-border rounded-xl p-5 shadow-sm">
                <p className="text-[13px] font-medium text-muted-foreground">Open tasks</p>
                <p className="text-[26px] font-bold mt-1.5 tabular-nums text-foreground">{openTasks}</p>
                <p className="text-[12px] text-muted-foreground mt-0.5">Across all projects</p>
              </div>
              <div className="bg-white dark:bg-card border border-border rounded-xl p-5 shadow-sm">
                <p className="text-[13px] font-medium text-muted-foreground">Completed</p>
                <p className="text-[26px] font-bold mt-1.5 tabular-nums text-foreground">{totalCompleted}</p>
                <p className="text-[12px] text-muted-foreground mt-0.5">Tasks done</p>
              </div>
              <div className="border border-[#BFDBFE] rounded-xl p-5" style={{ background: "linear-gradient(135deg,#EFF6FF,#FFFFFF 60%)" }}>
                <div className="flex items-center gap-1.5 mb-2">
                  <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                  <p className="text-[13px] font-semibold text-blue-700">Orbit AI</p>
                </div>
                <p className="text-[13px] text-slate-700 leading-relaxed">
                  {activeProjectCount > 0
                    ? `${activeProjectCount} active project${activeProjectCount > 1 ? "s" : ""} running — check your board for overdue tasks.`
                    : "No active projects. Start by creating your first project!"}
                </p>
              </div>
            </div>

            {/* ── Search + filter chips ───────────────────────────────────── */}
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2 h-[38px] px-3 rounded-[9px] border border-border bg-white dark:bg-card w-64 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search projects…"
                  className="border-none outline-none text-[13.5px] text-foreground bg-transparent flex-1 min-w-0 placeholder:text-muted-foreground"
                />
              </div>
              <div className="flex gap-1.5 flex-wrap">
                {STATUS_CHIPS.map((chip) => {
                  const active = statusFilter === chip.value
                  return (
                    <button
                      key={chip.value}
                      onClick={() => setStatusFilter(chip.value)}
                      className={cn(
                        "h-8 px-3 rounded-lg text-[12.5px] font-medium border transition-colors",
                        active
                          ? "bg-[#2563EB] text-white border-[#2563EB]"
                          : "bg-white dark:bg-card text-slate-600 dark:text-foreground border-border hover:bg-slate-50 dark:hover:bg-muted"
                      )}
                    >
                      {chip.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* ── Project cards grid ─────────────────────────────────────── */}
            {filteredProjects.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground text-[13.5px]">
                {searchQuery || statusFilter !== "ALL" ? "No projects match your filters." : "No projects yet. Create your first project!"}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredProjects.map((project) => {
                  const pill = STATUS_PILL[project.status] ?? STATUS_PILL.PLANNING
                  const total = project._count?.tasks ?? 0
                  const done = project.completedTaskCount ?? 0
                  const pct = total > 0 ? Math.round((done / total) * 100) : 0
                  const spaceColor = project.space?.color ? (COLOR_MAP[project.space.color] || project.space.color) : "#6366f1"
                  const members = project.users?.slice(0, 4) ?? []
                  const extra = (project.users?.length ?? 0) - 4
                  const due = project.endDate ? new Date(project.endDate).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : null

                  return (
                    <div
                      key={project.id}
                      onClick={() => router.push(`/projects/${project.id}`)}
                      className="bg-white dark:bg-card border border-border rounded-xl p-[18px] flex flex-col gap-3 cursor-pointer hover:border-slate-300 hover:shadow-md transition-all"
                    >
                      {/* Card header */}
                      <div className="flex items-start gap-2.5">
                        <div
                          className="w-[34px] h-[34px] rounded-[9px] flex-none flex items-center justify-center"
                          style={{ backgroundColor: spaceColor }}
                        >
                          {project.space?.icon ? (
                            <SpaceIcon name={project.space.icon} color="#ffffff" className="w-4 h-4" />
                          ) : (
                            <FolderOpen className="w-4 h-4 text-white" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[15px] font-bold text-foreground truncate">{project.name}</p>
                          <p className="text-[12px] text-muted-foreground mt-0.5 truncate">{project.space?.name ?? "No space"}</p>
                        </div>
                      </div>

                      {/* Description */}
                      {project.description && (
                        <p className="text-[12.5px] text-muted-foreground leading-relaxed line-clamp-2">{project.description}</p>
                      )}

                      {/* Status pill */}
                      <span
                        className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold px-2.5 py-0.5 rounded-full w-fit border"
                        style={{ color: pill.fg, background: pill.bg, borderColor: pill.bd }}
                      >
                        <span className="w-1.5 h-1.5 rounded-full" style={{ background: pill.fg }} />
                        {pill.label}
                      </span>

                      {/* Progress */}
                      <div>
                        <div className="flex items-center justify-between text-[11.5px] text-muted-foreground mb-1.5">
                          <span>Progress</span>
                          <span className="font-semibold text-foreground">{pct}%</span>
                        </div>
                        <div className="h-[5px] rounded-full bg-slate-100 dark:bg-muted">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{ width: `${pct}%`, backgroundColor: spaceColor }}
                          />
                        </div>
                      </div>

                      {/* Footer: avatars + due date */}
                      <div className="flex items-center gap-2.5 pt-1 border-t border-border/50">
                        <div className="flex">
                          {members.map((m, i) => {
                            const av = avatarColor(m.user.id)
                            return (
                              <div
                                key={m.user.id}
                                title={`${m.user.firstName} ${m.user.lastName}`}
                                className="w-6 h-6 rounded-full flex items-center justify-center text-[9.5px] font-bold border-2 border-white dark:border-card -ml-1.5 first:ml-0"
                                style={{ backgroundColor: av.bg, color: av.fg }}
                              >
                                {initials(m.user.firstName, m.user.lastName)}
                              </div>
                            )
                          })}
                          {extra > 0 && (
                            <div className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold border-2 border-white dark:border-card -ml-1.5 bg-slate-100 text-slate-500">
                              +{extra}
                            </div>
                          )}
                          {members.length === 0 && (
                            <span className="text-[11.5px] text-muted-foreground">No members</span>
                          )}
                        </div>
                        <span className="flex-1" />
                        {due && <span className="text-[11.5px] text-muted-foreground">Due {due}</span>}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {/* ── Bottom widgets ─────────────────────────────────────────── */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Active Spaces */}
              <div className="bg-white dark:bg-card border border-border rounded-xl overflow-hidden shadow-sm">
                <div className="px-5 py-4 border-b border-border">
                  <h3 className="text-[15px] font-semibold text-foreground">Active spaces</h3>
                </div>
                {activeSpaces.length === 0 ? (
                  <div className="px-5 py-6 text-[13px] text-muted-foreground text-center">No spaces yet.</div>
                ) : (
                  activeSpaces.slice(0, 6).map((space) => {
                    const spaceProjects = projects.filter((p) => p.spaceId === space.id)
                    const hexColor = space.color ? (COLOR_MAP[space.color] || space.color) : "#6366f1"
                    return (
                      <div
                        key={space.id}
                        className="flex items-center gap-3 px-5 py-3 border-t border-border/50 hover:bg-slate-50 dark:hover:bg-muted/40 cursor-pointer group"
                        onClick={() => {
                          if (spaceProjects.length > 0) router.push(`/projects/${spaceProjects[0].id}`)
                          else { setShowCreateProject(true); setCreateSpace(space.id) }
                        }}
                      >
                        <SpaceIcon name={space.icon} color={space.color} className="w-4 h-4 shrink-0" />
                        <span className="flex-1 text-[13px] text-foreground truncate">{space.name}</span>
                        <span className="text-[11.5px] text-muted-foreground">{spaceProjects.length} projects</span>
                        {hasPermission(["projects:edit", "projects:delete"]) && (
                          <div onClick={(e) => e.stopPropagation()} className="opacity-0 group-hover:opacity-100">
                            <DropdownMenu modal={false}>
                              <DropdownMenuTrigger asChild>
                                <button className="w-6 h-6 flex items-center justify-center rounded hover:bg-muted text-muted-foreground">
                                  <MoreHorizontal className="w-4 h-4" />
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="text-xs">
                                {hasPermission("projects:edit") && (
                                  <DropdownMenuItem onClick={(e) => handleEditSpace(space, e)}>
                                    <Edit className="w-3.5 h-3.5 mr-2" /> Edit Space
                                  </DropdownMenuItem>
                                )}
                                {hasPermission("projects:edit") && (
                                  <DropdownMenuItem onClick={(e) => handleArchiveSpace(space, e)}>
                                    <Archive className="w-3.5 h-3.5 mr-2" /> Archive Space
                                  </DropdownMenuItem>
                                )}
                                {hasPermission("projects:delete") && (
                                  <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem className="text-red-600" onClick={(e) => handleDeleteSpace(space, e)}>
                                      <Trash2 className="w-3.5 h-3.5 mr-2" /> Delete Space
                                    </DropdownMenuItem>
                                  </>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        )}
                      </div>
                    )
                  })
                )}
              </div>

              {/* Upcoming deadlines */}
              <div className="bg-white dark:bg-card border border-border rounded-xl overflow-hidden shadow-sm">
                <div className="px-5 py-4 border-b border-border">
                  <h3 className="text-[15px] font-semibold text-foreground">Upcoming deadlines</h3>
                </div>
                {upcomingDeadlines.length === 0 ? (
                  <div className="px-5 py-6 text-[13px] text-muted-foreground text-center">No upcoming deadlines.</div>
                ) : (
                  upcomingDeadlines.map((p) => {
                    const pill = STATUS_PILL[p.status] ?? STATUS_PILL.PLANNING
                    const due = p.endDate ? new Date(p.endDate).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : ""
                    return (
                      <div
                        key={p.id}
                        className="flex items-center gap-3 px-5 py-3 border-t border-border/50 hover:bg-slate-50 dark:hover:bg-muted/40 cursor-pointer"
                        onClick={() => router.push(`/projects/${p.id}`)}
                      >
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ background: pill.fg }} />
                        <span className="flex-1 text-[13px] text-foreground truncate">{p.name}</span>
                        <span className="text-[11.5px] text-muted-foreground shrink-0">{due}</span>
                      </div>
                    )
                  })
                )}
              </div>

              {/* Team activity (status-based) */}
              <div className="bg-white dark:bg-card border border-border rounded-xl overflow-hidden shadow-sm">
                <div className="px-5 py-4 border-b border-border flex items-center justify-between">
                  <h3 className="text-[15px] font-semibold text-foreground">Team activity</h3>
                  <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-emerald-700">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Live
                  </span>
                </div>
                {projects.slice(0, 4).map((p) => {
                  const pill = STATUS_PILL[p.status] ?? STATUS_PILL.PLANNING
                  return (
                    <div key={p.id} className="flex items-start gap-3 px-5 py-3 border-t border-border/50">
                      <div
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[9.5px] font-bold shrink-0"
                        style={{ background: `${pill.bg}`, color: pill.fg }}
                      >
                        {p.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0 text-[12px] text-slate-700 dark:text-foreground leading-relaxed">
                        <strong>{p.name}</strong> — {pill.label}
                        <span className="text-muted-foreground"> · {p._count?.tasks ?? 0} tasks</span>
                      </div>
                    </div>
                  )
                })}
                {projects.length === 0 && (
                  <div className="px-5 py-6 text-[13px] text-muted-foreground text-center">No projects yet.</div>
                )}
              </div>
            </div>

          </div>
        )}
      </div>

      {/* ── Dialogs ──────────────────────────────────────────────────────── */}

      <AlertDialog open={spaceConfirm !== null} onOpenChange={(open) => { if (!open) setSpaceConfirm(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{spaceConfirm?.type === "delete" ? "Delete Space" : "Archive Space"}</AlertDialogTitle>
            <AlertDialogDescription>
              {spaceConfirm?.type === "delete"
                ? `Permanently delete "${spaceConfirm.space.name}"? All projects will lose their space reference.`
                : `Archive "${spaceConfirm?.space.name ?? ""}"?`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button variant={spaceConfirm?.type === "delete" ? "destructive" : "default"} onClick={() => void confirmSpaceAction()}>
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
            <SheetDescription>Update the details, theme color, and icon.</SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label htmlFor="edit-space-name">Space Name</Label>
                <Input id="edit-space-name" value={editSpaceName} onChange={(e) => setEditSpaceName(e.target.value)} placeholder="e.g. Engineering, Marketing" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-space-desc">Description</Label>
                <Textarea id="edit-space-desc" value={editSpaceDescription} onChange={(e) => setEditSpaceDescription(e.target.value)} rows={2} className="resize-none" />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block">Theme Color</Label>
                <div className="flex flex-wrap gap-2.5 p-3 bg-muted/40 rounded-xl border border-border/40">
                  {CURATED_COLORS.map((c) => (
                    <button key={c.name} type="button" onClick={() => setEditSpaceColor(c.name)}
                      className={cn("w-6 h-6 rounded-full border border-black/10 shadow-sm transition-transform hover:scale-110 cursor-pointer", editSpaceColor === c.name && "ring-2 ring-primary ring-offset-2 scale-110")}
                      style={{ backgroundColor: c.value }} title={c.name}
                    />
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block">Space Icon</Label>
                <div className="grid grid-cols-6 gap-2 p-3 bg-muted/40 rounded-xl border border-border/40">
                  {CURATED_ICONS.map((iconName) => {
                    const Icon = (LucideIcons as any)[iconName]
                    if (!Icon) return null
                    return (
                      <button key={iconName} type="button" onClick={() => setEditSpaceIcon(iconName)}
                        className={cn("h-10 rounded-lg flex items-center justify-center hover:bg-white/80 dark:hover:bg-zinc-800 transition-colors border border-transparent cursor-pointer text-muted-foreground",
                          editSpaceIcon === iconName && "bg-white dark:bg-zinc-900 border-border/80 text-primary shadow-sm")}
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
              <Button variant="outline" onClick={() => setShowEditSpace(false)} disabled={isSpaceSubmitting} className="flex-1">Cancel</Button>
              <Button onClick={handleSaveEditSpace} disabled={!editSpaceName.trim() || isSpaceSubmitting} className="flex-1">
                {isSpaceSubmitting ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Create Project Sheet */}
      <Sheet open={showCreateProject} onOpenChange={(open) => { if (!isSubmitting) { setShowCreateProject(open); if (!open) setError("") } }}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>Create Project</SheetTitle>
            <SheetDescription>Create a new project to organise tasks and sprints.</SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label htmlFor="project-name">Project Name</Label>
                <Input id="project-name" placeholder="e.g. Website Launch, Sprint Q3" value={createName} onChange={(e) => setCreateName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="project-space">Space</Label>
                <Select value={createSpace} onValueChange={setCreateSpace}>
                  <SelectTrigger id="project-space"><SelectValue placeholder="Choose a Space" /></SelectTrigger>
                  <SelectContent>
                    {activeSpaces.map((space) => (
                      <SelectItem key={space.id} value={space.id}>{space.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="project-description">Description</Label>
                <Textarea id="project-description" placeholder="Describe this project…" rows={3} className="resize-none" value={createDescription} onChange={(e) => setCreateDescription(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="project-due-date">Due Date</Label>
                <Input id="project-due-date" type="date" value={createDueDate} min={new Date().toISOString().split("T")[0]} onChange={(e) => setCreateDueDate(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="project-template">Clone Config From (Optional)</Label>
                <Select value={createSourceProjectId} onValueChange={setCreateSourceProjectId}>
                  <SelectTrigger id="project-template"><SelectValue placeholder="Clone optional" /></SelectTrigger>
                  <SelectContent>
                    {projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <p className="text-[10px] text-muted-foreground">Clones Kanban columns and priorities from this project.</p>
              </div>
              {error && <p className="text-sm text-red-600">{error}</p>}
            </div>
            <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
              <Button variant="outline" onClick={() => { setShowCreateProject(false); setError("") }} disabled={isSubmitting} className="flex-1">Cancel</Button>
              <Button onClick={handleCreateProject} disabled={!createName.trim() || isSubmitting} className="flex-1">
                {isSubmitting ? "Creating…" : "Create Project"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
