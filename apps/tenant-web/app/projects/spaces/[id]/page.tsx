"use client"

import { useState, useEffect } from "react"
import { use } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { PageHeaderSkeleton, StatCardsSkeleton, CardGridSkeleton } from "@/components/ui/skeletons"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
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
  Settings,
  Users,
  CheckCircle,
  MoreHorizontal,
  Calendar,
  ArrowLeft,
  FolderOpen,
  Target,
  Eye,
  Edit,
  Trash2,
  Archive,
} from "lucide-react"
import Link from "next/link"
import { useTranslation } from "react-i18next"
import { useHasPermission } from "@/components/auth/permission-guard"
import { apiClient, type Space } from "@/lib/api"
import { toast } from "sonner"
import { z } from "zod"
import { LIMITS, requiredText, optionalText, optionalLongText } from "@/lib/validation/limits"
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

const spaceProjectSchema = z.object({
  name: requiredText("Project name", LIMITS.NAME),
  description: optionalLongText("Description", LIMITS.LONG),
  endDate: optionalText("End date", LIMITS.TINY),
  status: optionalText("Status", LIMITS.TINY),
})

interface Project {
  id: string
  name: string
  description?: string
  status: string
  endDate?: string
  spaceId?: string
  completedTaskCount?: number
  _count?: { tasks: number; users: number }
}

const STATUS_MAP: Record<string, string> = {
  PLANNING: "Planning",
  ACTIVE: "Active",
  ON_HOLD: "On Hold",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  ARCHIVED: "Archived",
}

const STATUS_COLOR: Record<string, string> = {
  Planning: "bg-yellow-100 text-yellow-800",
  Active: "bg-blue-100 text-blue-800",
  "On Hold": "bg-orange-100 text-orange-800",
  Completed: "bg-green-100 text-green-800",
  Cancelled: "bg-gray-100 text-gray-800",
  Archived: "bg-zinc-100 text-zinc-800",
}

export default function SpaceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const hasPermission = useHasPermission()
  const { t } = useTranslation()
  const { id } = use(params)

  const [space, setSpace] = useState<Space | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [filterStatus, setFilterStatus] = useState("all")

  // Create state
  const [showCreateProject, setShowCreateProject] = useState(false)
  const [createName, setCreateName] = useState("")
  const [createDescription, setCreateDescription] = useState("")
  const [createDueDate, setCreateDueDate] = useState("")
  const [isCreating, setIsCreating] = useState(false)
  const [createError, setCreateError] = useState("")

  // Edit state
  const [showEditProject, setShowEditProject] = useState(false)
  const [editingProject, setEditingProject] = useState<Project | null>(null)
  const [editName, setEditName] = useState("")
  const [editDescription, setEditDescription] = useState("")
  const [editStatus, setEditStatus] = useState("")
  const [editDueDate, setEditDueDate] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const [editError, setEditError] = useState("")

  // Delete state
  const [deletingProject, setDeletingProject] = useState<Project | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const loadProjects = async (status?: string) => {
    const res = await apiClient.getProjects({ 
      spaceId: id, 
      limit: 100,
      status: status === "all" ? undefined : status 
    })
    if (res.success && res.data) setProjects(res.data as Project[])
  }

  useEffect(() => {
    Promise.all([
      apiClient.getSpace(id),
      apiClient.getProjects({ spaceId: id, limit: 100, status: filterStatus === "all" ? undefined : filterStatus }),
    ]).then(([spaceRes, projRes]) => {
      if (spaceRes.success && spaceRes.data) setSpace(spaceRes.data)
      if (projRes.success && projRes.data) setProjects(projRes.data as Project[])
    }).catch(() => {
      toast.error("Could not load this space. Try again later.")
    }).finally(() => {
      setLoading(false)
    })
  }, [id, filterStatus])

  const handleArchiveProject = async (proj: Project) => {
    try {
      const res = await apiClient.updateProject(proj.id, { status: "ARCHIVED" })
      if (res.success) {
        toast.success(t("projects.page.toast_archived"))
        loadProjects(filterStatus)
      }
    } catch {
      toast.error(t("projects.page.toast_archive_failed"))
    }
  }

  useEffect(() => {
    const handleFocus = () => loadProjects(filterStatus)
    document.addEventListener("visibilitychange", handleFocus)
    return () => document.removeEventListener("visibilitychange", handleFocus)
  }, [id, filterStatus])

  const filteredProjects = projects.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.description ?? "").toLowerCase().includes(searchQuery.toLowerCase())
    return matchesSearch
  })

  const handleCreateProject = async () => {
    const check = spaceProjectSchema.safeParse({
      name: createName,
      description: createDescription,
      endDate: createDueDate,
    })
    if (!check.success) {
      setCreateError(check.error.issues[0]?.message ?? t("projects.space.fix_fields"))
      return
    }
    setIsCreating(true)
    setCreateError("")
    try {
      const res = await apiClient.createProject({
        name: createName.trim(),
        description: createDescription.trim() || undefined,
        spaceId: id,
        endDate: createDueDate || undefined,
        status: "PLANNING",
      })
      if (!res.success) { setCreateError(res.message || "Failed to create"); return }
      await loadProjects(filterStatus)
      setCreateName("")
      setCreateDescription("")
      setCreateDueDate("")
      setShowCreateProject(false)
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Failed to create")
    } finally {
      setIsCreating(false)
    }
  }

  const openEditDialog = (project: Project) => {
    setEditingProject(project)
    setEditName(project.name)
    setEditDescription(project.description ?? "")
    setEditStatus(project.status)
    setEditDueDate(project.endDate ? project.endDate.slice(0, 10) : "")
    setEditError("")
    setShowEditProject(true)
  }

  const handleEditProject = async () => {
    if (!editingProject) return
    const check = spaceProjectSchema.safeParse({
      name: editName,
      description: editDescription,
      status: editStatus,
      endDate: editDueDate,
    })
    if (!check.success) {
      setEditError(check.error.issues[0]?.message ?? t("projects.space.fix_fields"))
      return
    }
    setIsSaving(true)
    setEditError("")
    try {
      const res = await apiClient.updateProject(editingProject.id, {
        name: editName.trim(),
        description: editDescription.trim() || undefined,
        status: editStatus,
        endDate: editDueDate || undefined,
      })
      if (!res.success) { setEditError(res.message || "Failed to save"); return }
      setProjects((prev) =>
        prev.map((p) =>
          p.id === editingProject.id
            ? { ...p, name: editName.trim(), description: editDescription.trim(), status: editStatus, endDate: editDueDate }
            : p
        )
      )
      setShowEditProject(false)
      setEditingProject(null)
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Failed to save")
    } finally {
      setIsSaving(false)
    }
  }

  const handleDeleteProject = async () => {
    if (!deletingProject) return
    setIsDeleting(true)
    try {
      const res = await apiClient.deleteProject(deletingProject.id)
      if (!res.success) {
        toast.error(res.message || t("projects.space.toast_delete_failed"))
        return
      }
      setProjects((prev) => prev.filter((p) => p.id !== deletingProject.id))
      setDeletingProject(null)
      toast.success(t("projects.space.toast_deleted"))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("projects.space.toast_delete_failed"))
    } finally {
      setIsDeleting(false)
    }
  }

  const activeCount = projects.filter((p) => p.status === "ACTIVE").length
  const completedCount = projects.filter((p) => p.status === "COMPLETED").length

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeaderSkeleton />
        <StatCardsSkeleton count={3} />
        <CardGridSkeleton count={6} />
      </div>
    )
  }

  return (
    <div className="mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link href="/projects">
              <ArrowLeft className="w-4 h-4 mr-2" />
              {t("projects.space.back")}
            </Link>
          </Button>
        </div>
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-500/10 rounded-lg flex items-center justify-center shrink-0">
              <SpaceIcon name={space?.icon} color={space?.color} className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">
                {space?.name ?? "—"}
              </h1>
              <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 mt-1">
                {space?.description ?? ""}
              </p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <Button onClick={() => { setCreateError(""); setShowCreateProject(true) }} className="w-full sm:w-auto bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-xl">
              <Plus className="w-4 h-4 mr-2" />
              New Project
            </Button>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                <Target className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t("projects.space.total_projects")}</p>
                <p className="text-2xl font-bold">{projects.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t("projects.space.completed_projects")}</p>
                <p className="text-2xl font-bold">{completedCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                <FolderOpen className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">{t("projects.space.active_projects")}</p>
                <p className="text-2xl font-bold">{activeCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center">
                <Users className="w-5 h-5 text-indigo-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Members</p>
                <p className="text-2xl font-bold">
                  {projects.reduce((sum, p) => sum + (p._count?.users || 0), 0)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <Input
            placeholder={t("projects.space.search_placeholder")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 w-full"
          />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("projects.space.all_statuses")}</SelectItem>
            <SelectItem value="PLANNING">Planning</SelectItem>
            <SelectItem value="ACTIVE">Active</SelectItem>
            <SelectItem value="ON_HOLD">On Hold</SelectItem>
            <SelectItem value="COMPLETED">Completed</SelectItem>
            <SelectItem value="CANCELLED">Cancelled</SelectItem>
            <SelectItem value="ARCHIVED">Archived</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Projects Grid */}
      {filteredProjects.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <FolderOpen className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-lg font-medium">
            {projects.length === 0 ? t("projects.space.no_projects") : t("projects.space.no_match")}
          </p>
          {projects.length === 0 && (
            <p className="text-sm mt-1">{t("projects.space.no_projects_hint")}</p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProjects.map((project) => {
            const displayStatus = STATUS_MAP[project.status] ?? project.status
            const statusColor = STATUS_COLOR[displayStatus] ?? "bg-gray-100 text-gray-800"
            return (
              <Card key={project.id} className="hover:shadow-lg transition-shadow flex flex-col">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <Badge className={statusColor}>{displayStatus}</Badge>
                    <DropdownMenu modal={false}>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm">
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {hasPermission("projects:edit") && (
                          <DropdownMenuItem onClick={() => openEditDialog(project)}>
                            <Edit className="w-4 h-4 mr-2" />
                            {t("projects.space.menu_edit")}
                          </DropdownMenuItem>
                        )}
                        {hasPermission("projects:edit") && project.status !== "ARCHIVED" && (
                          <DropdownMenuItem onClick={() => handleArchiveProject(project)}>
                            <Archive className="w-4 h-4 mr-2" />
                            {t("projects.page.archive")}
                          </DropdownMenuItem>
                        )}
                        {hasPermission("projects:delete") && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-red-600"
                              onClick={() => setDeletingProject(project)}
                            >
                              <Trash2 className="w-4 h-4 mr-2" />
                              {t("projects.space.menu_delete")}
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  <CardTitle className="text-lg mt-2">{project.name}</CardTitle>
                  {project.description && (
                    <CardDescription className="text-sm line-clamp-2">
                      {project.description}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent className="pt-0 flex flex-col flex-1">
                  <div className="space-y-2 flex-1">
                    {project.endDate && (
                      <div className="flex items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
                        <Calendar className="w-4 h-4" />
                        <span>Due {project.endDate.slice(0, 10)}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
                      <CheckCircle className="w-4 h-4" />
                      <span>
                        {t("projects.space.progress", {
                          completed: project.completedTaskCount ?? 0,
                          total: project._count?.tasks ?? 0,
                        })}
                      </span>
                    </div>
                    {(project._count?.tasks ?? 0) > 0 && (
                      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-1.5">
                        <div
                           className="bg-green-500 h-1.5 rounded-full transition-all"
                           style={{ width: `${Math.round(((project.completedTaskCount ?? 0) / (project._count?.tasks ?? 1)) * 100)}%` }}
                        />
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2 mt-4">
                    <Button asChild variant="outline" className="flex-1">
                      <Link href={`/projects/${project.id}`}>
                        <Eye className="w-4 h-4 mr-2" />
                        {t("projects.space.view_project")}
                      </Link>
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => openEditDialog(project)}>
                      <Edit className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Create Project Sheet */}
      <Sheet open={showCreateProject} onOpenChange={(open) => { if (!isCreating) { setShowCreateProject(open); if (!open) setCreateError("") } }}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>{t("projects.space.create_title")}</SheetTitle>
            <SheetDescription>{t("projects.space.create_desc")}</SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label htmlFor="create-project-name">{t("projects.page.project_name")}</Label>
                <Input
                  id="create-project-name"
                  placeholder={t("projects.page.project_name_placeholder")}
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="create-project-description">{t("projects.page.description")}</Label>
                <Textarea
                  id="create-project-description"
                  placeholder={t("projects.page.describe_project")}
                  rows={3}
                  className="resize-none"
                  value={createDescription}
                  onChange={(e) => setCreateDescription(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="create-project-due-date">{t("projects.page.due_date")}</Label>
                <Input
                  id="create-project-due-date"
                  type="date"
                  value={createDueDate}
                  min={new Date().toISOString().split("T")[0]}
                  onChange={(e) => setCreateDueDate(e.target.value)}
                />
              </div>
              {createError && <p className="text-sm text-red-600">{createError}</p>}
            </div>
            <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
              <Button variant="outline" onClick={() => setShowCreateProject(false)} disabled={isCreating} className="flex-1">
                {t("projects.page.cancel")}
              </Button>
              <Button onClick={handleCreateProject} disabled={!createName.trim() || isCreating} className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground">
                {isCreating ? t("projects.page.creating") : t("projects.page.create_project")}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Edit Project Sheet */}
      <Sheet open={showEditProject} onOpenChange={(open) => { if (!isSaving) { setShowEditProject(open); if (!open) setEditingProject(null) } }}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>{t("projects.space.edit_title")}</SheetTitle>
            <SheetDescription>{editingProject?.name}</SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label htmlFor="edit-project-name">{t("projects.page.project_name")}</Label>
                <Input
                  id="edit-project-name"
                  placeholder={t("projects.page.project_name_placeholder")}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-project-description">{t("projects.page.description")}</Label>
                <Textarea
                  id="edit-project-description"
                  placeholder={t("projects.page.describe_project")}
                  rows={3}
                  className="resize-none"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-project-status">Status</Label>
                <Select value={editStatus} onValueChange={setEditStatus}>
                  <SelectTrigger id="edit-project-status">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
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
              <div className="space-y-2">
                <Label htmlFor="edit-project-due-date">{t("projects.page.due_date")}</Label>
                <Input
                  id="edit-project-due-date"
                  type="date"
                  value={editDueDate}
                  min={new Date().toISOString().split("T")[0]}
                  onChange={(e) => setEditDueDate(e.target.value)}
                />
              </div>
              {editError && <p className="text-sm text-red-600">{editError}</p>}
            </div>
            <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
              <Button variant="outline" onClick={() => setShowEditProject(false)} disabled={isSaving} className="flex-1">
                {t("projects.page.cancel")}
              </Button>
              <Button onClick={handleEditProject} disabled={!editName.trim() || isSaving} className="flex-1">
                {isSaving ? t("projects.page.saving") : t("projects.page.save_changes")}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Delete Dialog */}
      <Dialog open={!!deletingProject} onOpenChange={(open) => { if (!isDeleting && !open) setDeletingProject(null) }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("projects.space.delete_title")}</DialogTitle>
            <DialogDescription>
              {t("projects.space.delete_desc", { name: deletingProject?.name ?? "" })}
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-3 pt-2">
            <Button variant="outline" onClick={() => setDeletingProject(null)} disabled={isDeleting} className="flex-1">
              {t("projects.page.cancel")}
            </Button>
            <Button variant="destructive" onClick={handleDeleteProject} disabled={isDeleting} className="flex-1">
              {t("projects.page.delete")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
