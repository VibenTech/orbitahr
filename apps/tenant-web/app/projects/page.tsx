"use client"

import { useState, useEffect } from "react"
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

  return (
    <div className="space-y-4 md:space-y-6">
      {initialLoad ? (
        <div className="space-y-6">
          <PageHeaderSkeleton />
          <CardGridSkeleton count={6} />
        </div>
      ) : (
        <>
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight wrap-break-word">{t("projects.page.title")}</h1>
          <p className="text-muted-foreground text-sm sm:text-base wrap-break-word">
            {t("projects.page.subtitle")}
          </p>
        </div>
        {user && (user.role === "ADMIN" || user.role === "MANAGER") && (
          <div className="shrink-0">
            <Button onClick={() => setShowCreateProject(true)} size="sm">
              <Plus className="w-4 h-4 mr-2" />
              {t("projects.page.new_project")}
            </Button>
          </div>
        )}
      </div>

      {/* Search */}
      <div className="flex flex-col sm:flex-row gap-4 w-full">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <Input
            placeholder={t("projects.page.search_placeholder")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 w-full min-w-0"
          />
        </div>
      </div>

      {/* Department Cards */}
      <div className="space-y-6">
        {activeDepartments.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="py-12">
              <div className="text-center space-y-2">
                <Building2 className="w-8 h-8 mx-auto text-muted-foreground" />
                <p className="text-base font-medium">{t("projects.page.no_departments")}</p>
                <p className="text-sm text-muted-foreground">
                  {t("projects.page.no_departments_hint")}
                </p>
              </div>
            </CardContent>
          </Card>
        ) : filteredActiveDepartments.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="py-12">
              <div className="text-center space-y-2">
                <Search className="w-8 h-8 mx-auto text-muted-foreground" />
                <p className="text-base font-medium">{t("projects.page.no_matching")}</p>
                <p className="text-sm text-muted-foreground">
                  {t("projects.page.no_matching_hint")}
                </p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full">
            {filteredActiveDepartments.map((dept) => {
              const deptProjects = getProjectsForDept(dept.id)
              return (
                <Card
                  key={dept.id}
                  className="hover:shadow-lg transition-shadow cursor-pointer w-full"
                  onClick={() => router.push(`/projects/spaces/${dept.id}`)}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between min-w-0">
                      <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center shrink-0">
                        <Building2 className="w-5 h-5 text-blue-600" />
                      </div>
                      <div className="flex items-center gap-2 shrink-0 ml-2" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu modal={false}>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm">
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link href={`/projects/spaces/${dept.id}`}>
                                <FolderOpen className="w-4 h-4 mr-2" />
                                {t("projects.page.view_space")}
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={(e) => handleEditDept(dept, e)}>
                              <Edit className="w-4 h-4 mr-2" />
                              {t("projects.page.menu_edit")}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={(e) => handleArchiveDept(dept, e)}>
                              <Archive className="w-4 h-4 mr-2" />
                              {t("projects.page.menu_archive")}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-red-600" onClick={(e) => handleDeleteDept(dept, e)}>
                              <Trash2 className="w-4 h-4 mr-2" />
                              {t("projects.page.menu_delete")}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                    <div className="min-w-0 mt-3">
                      <CardTitle className="text-lg wrap-break-word">{dept.name}</CardTitle>
                      <CardDescription className="text-sm wrap-break-word">{dept.description}</CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                      <div className="flex items-center gap-4">
                        <span className="flex items-center gap-1">
                          <FolderOpen className="w-4 h-4 shrink-0" />
                          <span className="wrap-break-word">{t("projects.page.projects_count", { count: deptProjects.length })}</span>
                        </span>
                        <span className="flex items-center gap-1">
                          <Users className="w-4 h-4 shrink-0" />
                          <span className="wrap-break-word">{t("projects.page.employees_count", { count: dept._count?.users ?? 0 })}</span>
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>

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
        </>
      )}
    </div>
  )
}
