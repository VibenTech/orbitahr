"use client"

import { useState, useContext } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Plus,
  Search,
  FolderOpen,
  Users,
  Calendar,
  Clock,
  CheckCircle,
  MoreHorizontal,
  Grid3X3,
  List,
  Kanban,
  Calendar as CalendarIcon,
  BarChart3,
  Settings,
  Star,
  Edit,
  Trash2,
  Copy,
  Archive,
  Eye,
  Building2,
} from "lucide-react"
import Link from "next/link"
import { useUser } from "@/lib/stores/auth-store"
import { 
  mockDepartments, 
  mockProjects, 
  getProjectsByDepartment,
  canUserAccessProject 
} from "@/lib/project-management"
import { HeaderWithSidebar } from "@/components/layout/header-with-sidebar"

// Mock data for spaces and projects
const spaces = [
  {
    id: 1,
    name: "Product Development",
    description: "Main workspace for product development projects",
    color: "bg-blue-500",
    projectCount: 8,
    memberCount: 12,
    lastActive: "2 hours ago",
    isStarred: true,
  },
  {
    id: 2,
    name: "Marketing Team",
    description: "Marketing campaigns and content creation",
    color: "bg-green-500",
    projectCount: 5,
    memberCount: 8,
    lastActive: "1 day ago",
    isStarred: false,
  },
  {
    id: 3,
    name: "Engineering",
    description: "Technical projects and infrastructure",
    color: "bg-purple-500",
    projectCount: 12,
    memberCount: 15,
    lastActive: "30 minutes ago",
    isStarred: true,
  },
  {
    id: 4,
    name: "HR & Operations",
    description: "Human resources and operational projects",
    color: "bg-orange-500",
    projectCount: 3,
    memberCount: 6,
    lastActive: "3 days ago",
    isStarred: false,
  },
]

const recentProjects = [
  {
    id: 1,
    name: "Website Redesign",
    space: "Product Development",
    status: "In Progress",
    progress: 65,
    dueDate: "2024-03-15",
    assignees: ["John Doe", "Jane Smith"],
    priority: "high",
  },
  {
    id: 2,
    name: "Q1 Marketing Campaign",
    space: "Marketing Team",
    status: "Planning",
    progress: 25,
    dueDate: "2024-02-28",
    assignees: ["Mike Johnson"],
    priority: "medium",
  },
  {
    id: 3,
    name: "API Integration",
    space: "Engineering",
    status: "Testing",
    progress: 85,
    dueDate: "2024-02-20",
    assignees: ["Alex Chen", "Sarah Wilson"],
    priority: "high",
  },
]

export default function ProjectsPage() {
  const user = useUser()
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedView, setSelectedView] = useState("departments")
  const [showCreateProject, setShowCreateProject] = useState(false)
  const [newProjectName, setNewProjectName] = useState("")
  const [newProjectDepartment, setNewProjectDepartment] = useState("")
  const [newProjectDescription, setNewProjectDescription] = useState("")
  const [newProjectPriority, setNewProjectPriority] = useState<"low" | "medium" | "high" | "urgent">("medium")

  // Filter departments based on user permissions
  const accessibleDepartments = user ? mockDepartments.filter(dept => 
    user.role === "ADMIN" || user.role === "HR" || user.department === dept.name
  ) : []

  const filteredDepartments = accessibleDepartments.filter(dept =>
    dept.name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const filteredProjects = mockProjects.filter(project =>
    (project.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
     project.department.toLowerCase().includes(searchQuery.toLowerCase())) &&
    canUserAccessProject(user!, project)
  )

  return (
    <div className="container mx-auto p-6 space-y-6">
      <HeaderWithSidebar 
        title="Project Management"
        description="Manage your HRMS departments as project spaces, create projects, and organize tasks"
      >
          {user && (user.role === "ADMIN" || user.role === "MANAGER") && (
            <Button onClick={() => setShowCreateProject(true)}>
              <Plus className="w-4 h-4 mr-2" />
              New Project
            </Button>
          )}
      </HeaderWithSidebar>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <Input
            placeholder="Search spaces, projects, or tasks..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {/* Main Content */}
      <Tabs value={selectedView} onValueChange={setSelectedView} className="space-y-6">
        <TabsList>
          <TabsTrigger value="departments">Spaces (Departments)</TabsTrigger>
          <TabsTrigger value="projects">Projects</TabsTrigger>
          <TabsTrigger value="tasks">Tasks</TabsTrigger>
        </TabsList>

        <TabsContent value="departments" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredDepartments.map((dept) => {
              const deptProjects = getProjectsByDepartment(dept.name)
              return (
                <Card key={dept.id} className="hover:shadow-lg transition-shadow cursor-pointer">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                        <Building2 className="w-5 h-5 text-blue-600" />
                      </div>
                      <div className="flex items-center gap-2">
                        <Button variant="ghost" size="sm">
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                    <CardTitle className="text-lg">{dept.name}</CardTitle>
                    <CardDescription className="text-sm">{dept.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-400 mb-4">
                      <div className="flex items-center gap-2">
                        <span className="flex items-center gap-1">
                          <FolderOpen className="w-4 h-4" />
                          {deptProjects.length} projects
                        </span>
                        <span className="flex items-center gap-1">
                          <Users className="w-4 h-4" />
                          {dept.employees.length} employees
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button asChild variant="outline" className="flex-1">
                        <Link href={`/projects/spaces/${dept.id}`}>
                          <FolderOpen className="w-4 h-4 mr-2" />
                          View Department
                        </Link>
                      </Button>
                      <Button variant="outline" size="sm">
                        <Settings className="w-4 h-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </TabsContent>

      <TabsContent value="projects" className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProjects.map((project) => (
            <Card key={project.id} className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <Badge variant={project.priority === "high" ? "destructive" : "secondary"}>
                    {project.priority}
                  </Badge>
                  <Button variant="ghost" size="sm">
                    <MoreHorizontal className="w-4 h-4" />
                  </Button>
                </div>
                <CardTitle className="text-lg">{project.name}</CardTitle>
                <CardDescription className="text-sm">{project.department}</CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span>Progress</span>
                    <span className="font-medium">{project.progress}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${project.progress}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-400">
                    <span className="flex items-center gap-1">
                      <CalendarIcon className="w-4 h-4" />
                      Due {project.endDate}
                    </span>
                    <Badge variant="outline">{project.status}</Badge>
                  </div>
                  <div className="text-sm text-gray-600 dark:text-gray-400">
                    <span className="font-medium">Team:</span> {project.team.length} members
                  </div>
                </div>
                <div className="flex gap-2 mt-4">
                  <Button asChild variant="outline" className="flex-1">
                    <Link href={`/projects/${project.id}`}>
                      <Eye className="w-4 h-4 mr-2" />
                      View Project
                    </Link>
                  </Button>
                  <Button variant="outline" size="sm">
                    <Edit className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </TabsContent>

      <TabsContent value="tasks" className="space-y-6">
        <div className="text-center py-12">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No tasks yet</h3>
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            Create your first project to start adding tasks
          </p>
          <Button onClick={() => setShowCreateProject(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Create Project
          </Button>
        </div>
      </TabsContent>
      </Tabs>

      {/* Create Project Dialog */}
      <Dialog open={showCreateProject} onOpenChange={setShowCreateProject}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Project</DialogTitle>
            <DialogDescription>
              Create a new project within your department.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="project-name">Project Name</Label>
              <Input 
                id="project-name" 
                placeholder="Enter project name"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="project-description">Description</Label>
              <Textarea
                id="project-description"
                placeholder="Describe the project"
                rows={3}
                value={newProjectDescription}
                onChange={(e) => setNewProjectDescription(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="project-department">Department</Label>
                <Select value={newProjectDepartment} onValueChange={setNewProjectDepartment}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose department" />
                  </SelectTrigger>
                  <SelectContent>
                    {user && (user.role === "ADMIN" ? 
                      mockDepartments.map(dept => (
                        <SelectItem key={dept.id} value={dept.name}>
                          {dept.name}
                        </SelectItem>
                      )) : 
                      [user.department].map(dept => (
                        <SelectItem key={dept} value={dept}>
                          {dept}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="project-priority">Priority</Label>
                <Select value={newProjectPriority} onValueChange={(value: string) => setNewProjectPriority(value as "low" | "medium" | "high" | "urgent")}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose priority" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowCreateProject(false)} className="flex-1">
                Cancel
              </Button>
              <Button className="flex-1">Create Project</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Create Project Dialog */}
      <Dialog open={showCreateProject} onOpenChange={setShowCreateProject}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Project</DialogTitle>
            <DialogDescription>
              Create a new project within a space to organize your work.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="project-name">Project Name</Label>
              <Input id="project-name" placeholder="Enter project name" />
            </div>
            <div>
              <Label htmlFor="project-space">Space</Label>
              <Select>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a space" />
                </SelectTrigger>
                <SelectContent>
                  {spaces.map((space) => (
                    <SelectItem key={space.id} value={space.id.toString()}>
                      {space.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="project-description">Description</Label>
              <Textarea
                id="project-description"
                placeholder="Describe your project"
                rows={3}
              />
            </div>
            <div>
              <Label htmlFor="project-due-date">Due Date</Label>
              <Input id="project-due-date" type="date" />
            </div>
            <div className="flex gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowCreateProject(false)} className="flex-1">
                Cancel
              </Button>
              <Button className="flex-1">Create Project</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
