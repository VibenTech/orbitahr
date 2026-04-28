"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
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
  FolderOpen,
  Users,
  MoreHorizontal,
  Settings,
  Building2,
  Edit,
  Archive,
  Trash2,
} from "lucide-react"
import Link from "next/link"
import { useUser } from "@/lib/stores/auth-store"
import { apiClient, type Department } from "@/lib/api"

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
  const user = useUser()
  const [searchQuery, setSearchQuery] = useState("")
  const [showCreateProject, setShowCreateProject] = useState(false)
  const [createName, setCreateName] = useState("")
  const [createDepartment, setCreateDepartment] = useState("")
  const [createDescription, setCreateDescription] = useState("")
  const [createDueDate, setCreateDueDate] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState("")

  const [departments, setDepartments] = useState<Department[]>([])
  const [projects, setProjects] = useState<Project[]>([])

  useEffect(() => {
    apiClient.getDepartments().then((res) => {
      if (res.success && res.data) setDepartments(res.data)
    })
    apiClient.getProjects({ limit: 100 }).then((res) => {
      if (res.success && res.data) setProjects(res.data as Project[])
    })
  }, [])

  const accessibleDepartments = user
    ? departments.filter(
        (dept) =>
          user.role === "ADMIN" ||
          user.role === "HR" ||
          user.department?.name === dept.name
      )
    : []

  const filteredDepartments = accessibleDepartments.filter((dept) =>
    dept.name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const getProjectsForDept = (deptId: string) =>
    projects.filter((p) => p.departmentId === deptId)

  const handleCreateProject = async () => {
    if (!createName.trim()) return
    setIsSubmitting(true)
    setError("")
    try {
      const res = await apiClient.createProject({
        name: createName.trim(),
        description: createDescription.trim() || undefined,
        departmentId: createDepartment || undefined,
        endDate: createDueDate || undefined,
        status: "PLANNING",
      })
      if (!res.success) {
        setError(res.message || "Failed to create project")
        return
      }
      // Refresh projects list
      const updated = await apiClient.getProjects({ limit: 100 })
      if (updated.success && updated.data) setProjects(updated.data as Project[])
      setCreateName("")
      setCreateDepartment("")
      setCreateDescription("")
      setCreateDueDate("")
      setShowCreateProject(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create project")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight wrap-break-word">Project Management</h1>
          <p className="text-muted-foreground text-sm sm:text-base wrap-break-word">
            Manage your HRMS departments as project spaces and organize your work
          </p>
        </div>
        {user && (user.role === "ADMIN" || user.role === "MANAGER") && (
          <div className="shrink-0">
            <Button onClick={() => setShowCreateProject(true)} size="sm">
              <Plus className="w-4 h-4 mr-2" />
              New Project
            </Button>
          </div>
        )}
      </div>

      {/* Search */}
      <div className="flex flex-col sm:flex-row gap-4 w-full">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <Input
            placeholder="Search spaces and projects..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 w-full min-w-0"
          />
        </div>
      </div>

      {/* Department Cards */}
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full">
          {filteredDepartments.map((dept) => {
            const deptProjects = getProjectsForDept(dept.id)
            return (
              <Card key={dept.id} className="hover:shadow-lg transition-shadow cursor-pointer w-full">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between min-w-0">
                    <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center shrink-0">
                      <Building2 className="w-5 h-5 text-blue-600" />
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ml-2">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm">
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link href={`/projects/spaces/${dept.id}`}>
                              <FolderOpen className="w-4 h-4 mr-2" />
                              View Space
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem>
                            <Edit className="w-4 h-4 mr-2" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem>
                            <Archive className="w-4 h-4 mr-2" />
                            Archive
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="text-red-600">
                            <Trash2 className="w-4 h-4 mr-2" />
                            Delete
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
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-sm text-gray-600 dark:text-gray-400 mb-4">
                    <div className="flex items-center gap-4">
                      <span className="flex items-center gap-1">
                        <FolderOpen className="w-4 h-4 shrink-0" />
                        <span className="wrap-break-word">{deptProjects.length} projects</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="w-4 h-4 shrink-0" />
                        <span className="wrap-break-word">{dept._count?.users ?? 0} employees</span>
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Button asChild variant="outline" className="flex-1 w-full sm:w-auto">
                      <Link href={`/projects/spaces/${dept.id}`}>
                        <FolderOpen className="w-4 h-4 mr-2" />
                        <span className="hidden sm:inline">View Department</span>
                        <span className="sm:hidden">View</span>
                      </Link>
                    </Button>
                    <Button asChild variant="outline" size="sm" className="w-full sm:w-auto">
                      <Link href={`/projects/spaces/${dept.id}`}>
                        <Settings className="w-4 h-4" />
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>

      {/* Create Project Dialog */}
      <Dialog open={showCreateProject} onOpenChange={(open) => {
        if (!isSubmitting) {
          setShowCreateProject(open)
          if (!open) setError("")
        }
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Project</DialogTitle>
            <DialogDescription>
              Create a new project within a space to organize your work.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="project-name">Project Name</Label>
              <Input
                id="project-name"
                placeholder="Enter project name"
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="project-space">Department / Space</Label>
              <Select value={createDepartment} onValueChange={setCreateDepartment}>
                <SelectTrigger id="project-space">
                  <SelectValue placeholder="Choose a department" />
                </SelectTrigger>
                <SelectContent>
                  {accessibleDepartments.map((dept) => (
                    <SelectItem key={dept.id} value={dept.id}>
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="project-description">Description</Label>
              <Textarea
                id="project-description"
                placeholder="Describe your project"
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
                onChange={(e) => setCreateDueDate(e.target.value)}
              />
            </div>
            {error && (
              <p className="text-sm text-red-600">{error}</p>
            )}
            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                onClick={() => { setShowCreateProject(false); setError("") }}
                disabled={isSubmitting}
                className="flex-1 h-10"
              >
                Cancel
              </Button>
              <Button
                onClick={handleCreateProject}
                disabled={!createName.trim() || isSubmitting}
                className="flex-1 h-10 bg-green-600 hover:bg-green-700"
              >
                {isSubmitting ? "Creating..." : "Create Project"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
