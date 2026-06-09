import type { UserRole } from '@/lib/role-utils'
import { ROLE_NAVIGATION_ITEMS, AUTH_ROUTE_ROLES, toUserRole } from '@/lib/role-utils'
import {
    BarChart3,
    Briefcase,
    ClipboardCheck,
    Clock,
    DollarSign,
    FileText,
    Folder,
    FolderKanban,
    Gift,
    Heart,
    Home,
    Network,
    Settings,
    ShieldAlert,
    Target,
    User,
    UserX,
    Users,
    TrendingUp,
    Globe
} from 'lucide-react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface NavigationItem {
  name: string
  href: string
  icon: any
  roles: string[]
}

interface NavigationState {
  // UI Navigation state
  sidebarOpen: boolean
  sidebarCollapsed: boolean
  activeTab: string
  breadcrumbs: Array<{ label: string; href?: string }>

  // Route/role state
  currentRoute: string
  userRole: UserRole | null

  // UI Actions
  toggleSidebar: () => void
  toggleCollapsed: () => void
  setActiveTab: (tab: string) => void
  setBreadcrumbs: (breadcrumbs: Array<{ label: string; href?: string }>) => void

  // Route/role Actions
  setCurrentRoute: (route: string) => void
  setUserRole: (role: UserRole) => void
}

export const useNavigationStore = create<NavigationState>()(
  persist(
    (set, get) => ({
      // UI initial state
      sidebarOpen: false,
      sidebarCollapsed: false,
      activeTab: 'dashboard',
      breadcrumbs: [],

      // Route/role initial state
      currentRoute: '/',
      userRole: null,

      // UI actions
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
      toggleCollapsed: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setActiveTab: (tab: string) => set({ activeTab: tab }),
      setBreadcrumbs: (breadcrumbs: Array<{ label: string; href?: string }>) => set({ breadcrumbs }),

      // Route/role actions
      setCurrentRoute: (route: string) => set({ currentRoute: route }),
      setUserRole: (role: UserRole) => set({ userRole: role })
    }),
    {
      name: 'navigation-storage',
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
      }),
    },
  ),
)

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
  "Dev Test": ClipboardCheck,
  "Settings": Settings,
  "Team": Users,
  "Reports": BarChart3,
  "Analytics": BarChart3,
  "Performance reviews": Target,
  "Org chart": Network,
  "My documents": Folder,
  "My Attendance": Clock,
  "My Payroll": DollarSign,
  "Profile": User,
  "Team pulse": Target,
  "Schedules": Clock,
  "My schedule": Clock,
  "Succession": Network,
  "Workforce Planning": TrendingUp,
  "Announcements": FileText,
  "Audit Log": Settings,
  "Timesheet": FileText,
  "Disciplinary": ShieldAlert,
  "Offboarding": UserX,
  "Benefits": Gift,
  "Wellness": Heart,
  "Compliance": Globe,
}

// Memoized navigation items hook
export const useNavigationItems = () => {
  const userRole = useUserRole()

  if (!userRole) return []

  const roleItems = ROLE_NAVIGATION_ITEMS[userRole] || []

  const navigationItemsWithIcons = roleItems.map((item) => ({
    ...item,
    icon: ICON_MAP[item.name] || Home,
    roles: [userRole],
  }))

  return [BASE_NAVIGATION_ITEM, ...navigationItemsWithIcons]
}

// Public routes that don't require authentication
const PUBLIC_ROUTES = ["/", "/login", "/signup", "/pricing", "/features", "/about", "/contact"]

// Pure (non-hook) route access check — safe to call outside React render cycles
export function checkRouteAccess(route: string, role: string | null | undefined): boolean {
  if (!role) return false

  const canonical = toUserRole(role)

  const allowedRoles = AUTH_ROUTE_ROLES[route]
  if (allowedRoles) return allowedRoles.includes(canonical)

  for (const [baseRoute, roles] of Object.entries(AUTH_ROUTE_ROLES)) {
    if (route.startsWith(baseRoute + '/')) return roles.includes(canonical)
  }

  if (PUBLIC_ROUTES.includes(route)) return true

  return false
}

// Hook that takes route as parameter to avoid function creation in selector
export const useCanAccessRoute = (route: string) => {
  const userRole = useUserRole()
  return checkRouteAccess(route, userRole)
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
