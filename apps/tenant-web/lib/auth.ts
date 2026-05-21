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

import type { UserRole } from '@worksyncpro/shared-types'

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

// Role-based permissions for specific actions (keys are canonical UPPERCASE `UserRole`)
export const rolePermissions: Record<UserRole, string[]> = {
  ADMIN: [
    "manage_users",
    "manage_company",
    "view_all_data",
    "manage_payroll",
    "manage_attendance",
    "manage_projects", // Can manage all projects across all departments
    "manage_jobs",
    "view_all_departments",
  ],
  MANAGER: [
    "view_team_data",
    "manage_team_attendance",
    "manage_team_projects", // Can manage projects within their department
    "view_team_payroll",
    "manage_department_projects",
    "assign_tasks_to_team",
  ],
  HR: [
    "manage_employees",
    "manage_attendance",
    "manage_payroll",
    "manage_jobs",
    "view_hr_analytics",
    "view_all_projects", // Can view all projects for reporting
    "generate_project_reports",
  ],
  EMPLOYEE: [
    "view_own_data",
    "manage_own_attendance",
    "view_own_payroll",
    "view_assigned_tasks", // Can view tasks assigned to them
    "update_task_status", // Can update status of assigned tasks
    "comment_on_tasks", // Can comment on assigned tasks
  ],
}

// Department-based project permissions
export const departmentProjectPermissions = {
  // Who can create projects in each department
  createProject: {
    ADMIN: true, // Can create projects in any department
    MANAGER: "own" as const, // Can only create projects in their own department
    HR: false, // Cannot create projects
    EMPLOYEE: false, // Cannot create projects
  },

  // Who can manage projects in each department
  manageProjects: {
    ADMIN: true, // Can manage all projects
    MANAGER: "own" as const, // Can manage projects in their own department
    HR: "view" as const, // Can only view projects for reporting
    EMPLOYEE: "assigned" as const, // Can only see assigned tasks
  },

  // Who can assign tasks
  assignTasks: {
    ADMIN: true, // Can assign tasks to anyone
    MANAGER: "own" as const, // Can assign tasks within their department
    HR: false, // Cannot assign tasks
    EMPLOYEE: false, // Cannot assign tasks
  },
}

export function hasPermission(userRole: UserRole, permission: string): boolean {
  const bucket = rolePermissions[userRole]
  return bucket?.includes(permission) ?? false
}

export function canAccessRoute(userRole: UserRole, route: string): boolean {
  // Define all authenticated routes with their allowed roles (canonical UPPERCASE)
  const routePermissions: Record<string, UserRole[]> = {
    // Dashboard routes
    "/dashboard/admin": ["ADMIN"],
    "/dashboard/manager": ["MANAGER"],
    "/dashboard/hr": ["HR"],
    "/dashboard/employee": ["EMPLOYEE"],

    // Core feature routes
    "/employees": ["ADMIN", "HR"],
    "/attendance": ["ADMIN", "HR", "MANAGER"],
    "/payroll": ["ADMIN", "HR"],
    "/jobs": ["ADMIN", "HR"],
    "/settings": ["ADMIN", "MANAGER", "HR", "EMPLOYEE"],

    // Project management routes (authenticated)
    "/projects": ["ADMIN", "MANAGER", "EMPLOYEE"],
  }

  // Check exact route match first
  const allowedRoles = routePermissions[route]
  if (allowedRoles) {
    return allowedRoles.includes(userRole)
  }

  // Check if route starts with any allowed parent route (for dynamic routes)
  for (const [baseRoute, roles] of Object.entries(routePermissions)) {
    if (route.startsWith(baseRoute + "/")) {
      return roles.includes(userRole)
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
