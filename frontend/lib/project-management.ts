// Project Management Types and Data
// Integrated with HRMS departments and user system

import { User } from "./auth"

// Project Status Types
export type ProjectStatus = "planning" | "active" | "on-hold" | "completed" | "cancelled"
export type TaskStatus = "todo" | "in-progress" | "review" | "done" | "blocked"
export type TaskPriority = "low" | "medium" | "high" | "urgent"

// Task and Project Interfaces
export interface Task {
  id: string
  title: string
  description: string
  status: TaskStatus
  priority: TaskPriority
  assigneeId: string
  assignee: User
  projectId: string
  dueDate: string
  startDate: string
  estimatedHours: number
  actualHours: number
  tags: string[]
  attachments: Attachment[]
  comments: TaskComment[]
  subtasks: Subtask[]
  dependencies: string[] // Array of task IDs this task depends on
  createdAt: string
  updatedAt: string
}

export interface Subtask {
  id: string
  title: string
  completed: boolean
  assigneeId?: string
  assignee?: User
  dueDate?: string
}

export interface TaskComment {
  id: string
  content: string
  authorId: string
  author: User
  createdAt: string
  mentions: string[] // Array of user IDs mentioned with @
}

export interface Attachment {
  id: string
  name: string
  url: string
  size: number
  type: string
  uploadedBy: string
  uploadedAt: string
}

export interface Project {
  id: string
  name: string
  description: string
  department: string
  status: ProjectStatus
  priority: TaskPriority
  startDate: string
  endDate: string
  budget: number
  actualCost: number
  progress: number
  managerId: string
  manager: User
  team: User[]
  tasks: Task[]
  tags: string[]
  attachments: Attachment[]
  createdAt: string
  updatedAt: string
}

export interface Department {
  id: string
  name: string
  description: string
  managerId: string
  manager: User
  employees: User[]
  projects: Project[]
  totalProjects: number
  activeProjects: number
  completedProjects: number
}

// Mock Department Data (integrated with HRMS)
export const mockDepartments: Department[] = [
  {
    id: "dept-1",
    name: "Engineering",
    description: "Software development and technical operations",
    managerId: "2",
    manager: {
      id: "2",
      email: "manager@worksyncpro.com",
      firstName: "Sarah",
      lastName: "Manager",
      role: "manager",
      companyId: "company-1",
      department: "Engineering",
      position: "Engineering Manager",
      isManager: true,
    },
    employees: [],
    projects: [],
    totalProjects: 0,
    activeProjects: 0,
    completedProjects: 0,
  },
  {
    id: "dept-2",
    name: "Sales",
    description: "Sales and business development",
    managerId: "5",
    manager: {
      id: "5",
      email: "sales@worksyncpro.com",
      firstName: "Alex",
      lastName: "Sales",
      role: "manager",
      companyId: "company-1",
      department: "Sales",
      position: "Sales Manager",
      isManager: true,
    },
    employees: [],
    projects: [],
    totalProjects: 0,
    activeProjects: 0,
    completedProjects: 0,
  },
  {
    id: "dept-3",
    name: "Marketing",
    description: "Marketing and brand management",
    managerId: "6",
    manager: {
      id: "6",
      email: "marketing@worksyncpro.com",
      firstName: "Lisa",
      lastName: "Marketing",
      role: "manager",
      companyId: "company-1",
      department: "Marketing",
      position: "Marketing Manager",
      isManager: true,
    },
    employees: [],
    projects: [],
    totalProjects: 0,
    activeProjects: 0,
    completedProjects: 0,
  },
  {
    id: "dept-4",
    name: "Human Resources",
    description: "HR operations and employee management",
    managerId: "3",
    manager: {
      id: "3",
      email: "hr@worksyncpro.com",
      firstName: "Emily",
      lastName: "HR",
      role: "hr",
      companyId: "company-1",
      department: "Human Resources",
      position: "HR Specialist",
      isManager: false,
    },
    employees: [],
    projects: [],
    totalProjects: 0,
    activeProjects: 0,
    completedProjects: 0,
  },
]

// Mock Project Data
export const mockProjects: Project[] = [
  {
    id: "proj-1",
    name: "Website Redesign",
    description: "Complete overhaul of the company website with modern design and improved UX",
    department: "Engineering",
    status: "active",
    priority: "high",
    startDate: "2024-01-15",
    endDate: "2024-04-15",
    budget: 25000,
    actualCost: 15000,
    progress: 65,
    managerId: "2",
    manager: {
      id: "2",
      email: "manager@worksyncpro.com",
      firstName: "Sarah",
      lastName: "Manager",
      role: "manager",
      companyId: "company-1",
      department: "Engineering",
      position: "Engineering Manager",
      isManager: true,
    },
    team: [],
    tasks: [],
    tags: ["Design", "Frontend", "UX"],
    attachments: [],
    createdAt: "2024-01-15",
    updatedAt: "2024-02-15",
  },
  {
    id: "proj-2",
    name: "Mobile App Development",
    description: "Develop a mobile application for iOS and Android platforms",
    department: "Engineering",
    status: "planning",
    priority: "medium",
    startDate: "2024-03-01",
    endDate: "2024-08-01",
    budget: 50000,
    actualCost: 0,
    progress: 15,
    managerId: "2",
    manager: {
      id: "2",
      email: "manager@worksyncpro.com",
      firstName: "Sarah",
      lastName: "Manager",
      role: "manager",
      companyId: "company-1",
      department: "Engineering",
      position: "Engineering Manager",
      isManager: true,
    },
    team: [],
    tasks: [],
    tags: ["Mobile", "iOS", "Android"],
    attachments: [],
    createdAt: "2024-02-01",
    updatedAt: "2024-02-15",
  },
  {
    id: "proj-3",
    name: "Q1 Sales Campaign",
    description: "Launch comprehensive sales campaign for Q1 2024",
    department: "Sales",
    status: "active",
    priority: "high",
    startDate: "2024-01-01",
    endDate: "2024-03-31",
    budget: 15000,
    actualCost: 8000,
    progress: 45,
    managerId: "5",
    manager: {
      id: "5",
      email: "sales@worksyncpro.com",
      firstName: "Alex",
      lastName: "Sales",
      role: "manager",
      companyId: "company-1",
      department: "Sales",
      position: "Sales Manager",
      isManager: true,
    },
    team: [],
    tasks: [],
    tags: ["Sales", "Campaign", "Q1"],
    attachments: [],
    createdAt: "2024-01-01",
    updatedAt: "2024-02-15",
  },
]

// Mock Task Data
export const mockTasks: Task[] = [
  {
    id: "task-1",
    title: "Design homepage layout",
    description: "Create wireframes and mockups for the new homepage design",
    status: "in-progress",
    priority: "high",
    assigneeId: "4",
    assignee: {
      id: "4",
      email: "employee@worksyncpro.com",
      firstName: "Mike",
      lastName: "Employee",
      role: "employee",
      companyId: "company-1",
      department: "Engineering",
      position: "Software Developer",
      isManager: false,
    },
    projectId: "proj-1",
    dueDate: "2024-02-28",
    startDate: "2024-02-01",
    estimatedHours: 16,
    actualHours: 8,
    tags: ["Design", "Frontend"],
    attachments: [],
    comments: [],
    subtasks: [
      {
        id: "sub-1",
        title: "Create wireframes",
        completed: true,
        assigneeId: "4",
        dueDate: "2024-02-15",
      },
      {
        id: "sub-2",
        title: "Design mockups",
        completed: false,
        assigneeId: "4",
        dueDate: "2024-02-28",
      },
    ],
    dependencies: [],
    createdAt: "2024-02-01",
    updatedAt: "2024-02-15",
  },
  {
    id: "task-2",
    title: "Implement authentication system",
    description: "Build user authentication and authorization system",
    status: "todo",
    priority: "high",
    assigneeId: "4",
    assignee: {
      id: "4",
      email: "employee@worksyncpro.com",
      firstName: "Mike",
      lastName: "Employee",
      role: "employee",
      companyId: "company-1",
      department: "Engineering",
      position: "Software Developer",
      isManager: false,
    },
    projectId: "proj-1",
    dueDate: "2024-03-15",
    startDate: "2024-03-01",
    estimatedHours: 24,
    actualHours: 0,
    tags: ["Backend", "Security"],
    attachments: [],
    comments: [],
    subtasks: [],
    dependencies: ["task-1"],
    createdAt: "2024-02-01",
    updatedAt: "2024-02-01",
  },
]

// Utility Functions
export function getProjectById(projectId: string): Project | undefined {
  return mockProjects.find(project => project.id === projectId)
}

export function getProjectsByDepartment(department: string): Project[] {
  return mockProjects.filter(project => project.department === department)
}

export function getTasksByProject(projectId: string): Task[] {
  return mockTasks.filter(task => task.projectId === projectId)
}

export function getTasksByAssignee(assigneeId: string): Task[] {
  return mockTasks.filter(task => task.assigneeId === assigneeId)
}

export function getDepartmentByName(name: string): Department | undefined {
  return mockDepartments.find(dept => dept.name === name)
}

export function canUserAccessProject(user: User, project: Project): boolean {
  if (user.role === "admin") return true
  if (user.role === "hr") return true
  if (user.role === "manager" && user.department === project.department) return true
  if (user.role === "employee" && project.team.some(member => member.id === user.id)) return true
  return false
}

export function getKanbanColumns(): { id: TaskStatus; title: string; color: string }[] {
  return [
    { id: "todo", title: "To Do", color: "bg-gray-500" },
    { id: "in-progress", title: "In Progress", color: "bg-blue-500" },
    { id: "review", title: "Review", color: "bg-yellow-500" },
    { id: "done", title: "Done", color: "bg-green-500" },
    { id: "blocked", title: "Blocked", color: "bg-red-500" },
  ]
}
