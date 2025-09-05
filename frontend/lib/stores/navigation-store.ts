import { create } from 'zustand'
import { UserRole, ROLE_NAVIGATION_ITEMS } from '@/lib/role-utils'
import { 
  Home, 
  Users, 
  Clock, 
  DollarSign, 
  Briefcase, 
  FolderKanban, 
  MessageSquare, 
  Settings, 
  BarChart3, 
  User,
  FileText
} from 'lucide-react'

export interface NavigationItem {
  name: string
  href: string
  icon: any
  roles: string[]
}

interface NavigationState {
  // State
  currentRoute: string
  userRole: UserRole | null
  
  // Actions
  setCurrentRoute: (route: string) => void
  setUserRole: (role: UserRole) => void
}

export const useNavigationStore = create<NavigationState>((set, get) => ({
  // Initial state
  currentRoute: '/',
  userRole: null,

  // Actions
  setCurrentRoute: (route: string) => {
    set({ currentRoute: route })
  },

  setUserRole: (role: UserRole) => {
    set({ userRole: role })
  },
}))

// Selectors
export const useCurrentRoute = () => useNavigationStore((state) => state.currentRoute)
export const useUserRole = () => useNavigationStore((state) => state.userRole)
// Static configuration moved outside to avoid recreation
const BASE_NAVIGATION_ITEM: NavigationItem = {
  name: "Dashboard",
  href: "/dashboard",
  icon: Home,
  roles: ["ADMIN", "MANAGER", "HR", "EMPLOYEE"],
}

const ICON_MAP: Record<string, any> = {
  "Employees": Users,
  "Attendance": Clock,
  "Leave Management": FileText,
  "Payroll": DollarSign,
  "Jobs": Briefcase,
  "Projects": FolderKanban,
  "Communication": MessageSquare,
  "Settings": Settings,
  "Team": Users,
  "Reports": BarChart3,
  "My Attendance": Clock,
  "My Payroll": DollarSign,
  "Profile": User
}

// Memoized navigation items hook
export const useNavigationItems = () => {
  const userRole = useUserRole()
  
  if (!userRole) return []

  // Get role-specific navigation items
  const roleItems = ROLE_NAVIGATION_ITEMS[userRole] || []
  
  // Create navigation items with icons
  const navigationItemsWithIcons = roleItems.map(item => ({
    ...item,
    icon: ICON_MAP[item.name] || Home,
    roles: [userRole] // Each item is specific to the current user role
  }))

  return [BASE_NAVIGATION_ITEM, ...navigationItemsWithIcons]
}

// Route permissions configuration
const ROUTE_PERMISSIONS: Record<string, string[]> = {
  // Dashboard routes
  "/dashboard": ["ADMIN", "MANAGER", "HR", "EMPLOYEE"],
  
  // Core feature routes
  "/employees": ["ADMIN", "HR"],
  "/attendance": ["ADMIN", "HR", "MANAGER"],
  "/leave": ["ADMIN", "HR", "MANAGER", "EMPLOYEE"],
  "/payroll": ["ADMIN", "HR"],
  "/jobs": ["ADMIN", "HR"],
  "/settings": ["ADMIN", "MANAGER", "HR", "EMPLOYEE"],
  
  // Project management routes
  "/projects": ["ADMIN", "MANAGER", "EMPLOYEE"],

  // Communication routes
  "/communication": ["ADMIN", "MANAGER", "HR", "EMPLOYEE"],
}

// Public routes that don't require authentication
const PUBLIC_ROUTES = ["/", "/login", "/signup", "/pricing", "/features", "/about", "/contact"]

// Hook that takes route as parameter to avoid function creation in selector
export const useCanAccessRoute = (route: string) => {
  const userRole = useUserRole()
  
  if (!userRole) return false

  // Check exact route match first
  const allowedRoles = ROUTE_PERMISSIONS[route]
  if (allowedRoles) {
    return allowedRoles.includes(userRole)
  }

  // Check if route starts with any allowed parent route (for dynamic routes)
  for (const [baseRoute, roles] of Object.entries(ROUTE_PERMISSIONS)) {
    if (route.startsWith(baseRoute + "/")) {
      return roles.includes(userRole)
    }
  }

  // For public routes that don't require authentication
  if (PUBLIC_ROUTES.includes(route)) {
    return true
  }

  // All other routes require authentication and proper role
  return false
}
export const useDashboardRoute = () => useNavigationStore((state) => {
  const { userRole } = state
  if (!userRole) return '/login'
  return '/dashboard'
})
// Individual action selectors to avoid object recreation
export const useSetCurrentRoute = () => useNavigationStore((state) => state.setCurrentRoute)
export const useSetUserRole = () => useNavigationStore((state) => state.setUserRole)

// Note: Use individual selectors instead of useNavigationActions to avoid object recreation
// Example: const setUserRole = useSetUserRole() instead of const { setUserRole } = useNavigationActions()
