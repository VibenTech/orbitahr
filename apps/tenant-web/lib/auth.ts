// Authentication utilities and types
// 
// This file defines the authentication system for WorkSyncPro:
// - User roles and permissions
// - Route access control
// - Project management security
//
// All project routes (/projects/*) are authenticated and require:
// - Valid user session
// - Appropriate role permissions (admin, manager, or employee)
// - Route-specific access control
//
// UserRole is the canonical uppercase type from role-utils.

import type { UserRole } from './role-utils'

export type { UserRole }

export interface User {
  id: string
  email: string
  firstName: string
  lastName: string
  role: UserRole
  /** Optional org key for client-side settings persistence (tenant HR records may populate this). */
  companyId?: string
  avatar?: string
  department: string
  position: string
  managerId?: string
  isManager: boolean
}

// NOTE: UserRole is re-exported from role-utils above (uppercase: 'ADMIN' | 'MANAGER' | 'HR' | 'EMPLOYEE')
// Do NOT redefine it here.

export interface AuthState {
  user: User | null
  isLoading: boolean
  isAuthenticated: boolean
}

// Mock user data for demonstration
export const mockUsers: Record<string, User> = {
  "admin@worksyncpro.com": {
    id: "1",
    email: "admin@worksyncpro.com",
    firstName: "John",
    lastName: "Admin",
    role: "ADMIN",
    department: "IT",
    position: "System Administrator",
    isManager: true,
  },
  "manager@worksyncpro.com": {
    id: "2",
    email: "manager@worksyncpro.com",
    firstName: "Sarah",
    lastName: "Manager",
    role: "MANAGER",
    department: "Sales",
    position: "Sales Manager",
    isManager: true,
  },
  "hr@worksyncpro.com": {
    id: "3",
    email: "hr@worksyncpro.com",
    firstName: "Emily",
    lastName: "HR",
    role: "HR",
    department: "Human Resources",
    position: "HR Specialist",
    isManager: false,
  },
  "employee@worksyncpro.com": {
    id: "4",
    email: "employee@worksyncpro.com",
    firstName: "Mike",
    lastName: "Employee",
    role: "EMPLOYEE",
    department: "Engineering",
    position: "Software Developer",
    isManager: false,
  },
}

// Role-based permissions for specific actions
export const rolePermissions = {
  admin: [
    "manage_users",
    "manage_company", 
    "view_all_data",
    "manage_payroll",
    "manage_attendance",
    "manage_projects",      // Can manage all projects across all departments
    "manage_jobs",
    "view_all_departments",
  ],
  manager: [
    "view_team_data", 
    "manage_team_attendance", 
    "manage_team_projects",  // Can manage projects within their department
    "view_team_payroll",
    "manage_department_projects",
    "assign_tasks_to_team",
  ],
  hr: [
    "manage_employees", 
    "manage_attendance", 
    "manage_payroll", 
    "manage_jobs", 
    "view_hr_analytics",
    "view_all_projects",     // Can view all projects for reporting
    "generate_project_reports",
  ],
  employee: [
    "view_own_data", 
    "manage_own_attendance", 
    "view_own_payroll", 
    "view_assigned_tasks",   // Can view tasks assigned to them
    "update_task_status",    // Can update status of assigned tasks
    "comment_on_tasks",      // Can comment on assigned tasks
  ],
}

// Department-based project permissions
export const departmentProjectPermissions = {
  // Who can create projects in each department
  createProject: {
    admin: true,        // Can create projects in any department
    manager: "own",     // Can only create projects in their own department
    hr: false,          // Cannot create projects
    employee: false,    // Cannot create projects
  },
  
  // Who can manage projects in each department
  manageProjects: {
    admin: true,        // Can manage all projects
    manager: "own",     // Can manage projects in their own department
    hr: "view",         // Can only view projects for reporting
    employee: "assigned", // Can only see assigned tasks
  },
  
  // Who can assign tasks
  assignTasks: {
    admin: true,        // Can assign tasks to anyone
    manager: "own",     // Can assign tasks within their department
    hr: false,          // Cannot assign tasks
    employee: false,    // Cannot assign tasks
  },
}

export function hasPermission(userRole: UserRole, permission: string): boolean {
  const bucket = rolePermissions[userRole.toLowerCase() as keyof typeof rolePermissions]
  return bucket?.includes(permission) || false
}

export function canAccessRoute(userRole: UserRole, route: string): boolean {
  // Define all authenticated routes with their allowed roles
  const routePermissions: Record<string, string[]> = {
    // Dashboard routes
    "/dashboard/admin": ["admin"],
    "/dashboard/manager": ["manager"],
    "/dashboard/hr": ["hr"],
    "/dashboard/employee": ["employee"],
    
    // Core feature routes
    "/employees": ["admin", "hr"],
    "/attendance": ["admin", "hr", "manager"],
    "/payroll": ["admin", "hr"],
    "/jobs": ["admin", "hr"],
    "/settings": ["admin", "manager", "hr", "employee"],
    
    // Project management routes (authenticated)
    "/projects": ["admin", "manager", "employee"],
  }

  const normalizedRole = userRole.toLowerCase()

  // Check exact route match first
  const allowedRoles = routePermissions[route]
  if (allowedRoles) {
    return allowedRoles.includes(normalizedRole)
  }

  // Check if route starts with any allowed parent route (for dynamic routes)
  for (const [baseRoute, roles] of Object.entries(routePermissions)) {
    if (route.startsWith(baseRoute + "/")) {
      return roles.includes(normalizedRole)
    }
  }

  // For public routes that don't require authentication
  const publicRoutes = ["/", "/login", "/signup", "/pricing", "/features", "/about", "/contact"]
  if (publicRoutes.includes(route)) {
    return true
  }

  // All other routes require authentication and proper role
  return false
}

// Helper functions for department-based project permissions
export function canCreateProjectInDepartment(user: User, department: string): boolean {
  if (user.role === "ADMIN") return true
  if (user.role === "MANAGER" && user.department === department) return true
  return false
}

export function canManageProject(user: User, projectDepartment: string): boolean {
  if (user.role === "ADMIN") return true
  if (user.role === "MANAGER" && user.department === projectDepartment) return true
  return false
}

export function canAssignTasks(user: User, targetDepartment: string): boolean {
  if (user.role === "ADMIN") return true
  if (user.role === "MANAGER" && user.department === targetDepartment) return true
  return false
}

export function canViewProject(user: User, projectDepartment: string): boolean {
  if (user.role === "ADMIN") return true
  if (user.role === "MANAGER" && user.department === projectDepartment) return true
  if (user.role === "HR") return true
  return false
}

export function getAccessibleDepartments(user: User): string[] {
  if (user.role === "ADMIN") {
    // Admin can see all departments
    return ["IT", "Sales", "Marketing", "Engineering", "Human Resources", "Finance", "Operations"]
  }
  if (user.role === "MANAGER") {
    // Manager can only see their own department
    return [user.department]
  }
  if (user.role === "HR") {
    // HR can see all departments for reporting
    return ["IT", "Sales", "Marketing", "Engineering", "Human Resources", "Finance", "Operations"]
  }
  // Employee can only see their own department
  return [user.department]
}
