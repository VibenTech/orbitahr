"use client"

import type React from "react"

import { useState, useEffect, useLayoutEffect } from "react"
import Link from "next/link"
import { useRouter, usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Users,
  Clock,
  FolderKanban,
  MessageSquare,
  Calendar,
  DollarSign,
  Briefcase,
  Settings,
  Menu,
  X,
  BarChart3,
  LogOut,
  User,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Package,
  Sparkles,
  ClipboardCheck,
  FlaskConical,
} from "lucide-react"
import { useAuthStore } from "@/lib/stores/auth-store"
import { useNavigationStore } from "@/lib/stores/navigation-store"
import { getNavigationItemsForRole } from "@/lib/role-utils"
import { useTenantFeatures } from "@/hooks/use-feature-flag"
import { NotificationsPopover } from "@/components/layout/notifications-popover"
import { getTenantDisplayName } from "@/lib/tenant-display-name"

interface DashboardLayoutProps {
  children: React.ReactNode
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const router = useRouter()
  const pathname = usePathname()
  const { user, logout } = useAuthStore()
  const { sidebarOpen, sidebarCollapsed, toggleSidebar, toggleCollapsed } = useNavigationStore()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { features, isLoaded } = useTenantFeatures()
  const [resolvedTenantSlug, setResolvedTenantSlug] = useState<string | null>(null)
  const [clientHostname, setClientHostname] = useState('')
  const [brandReady, setBrandReady] = useState(false)

  useLayoutEffect(() => {
    setClientHostname(window.location.hostname)
    setBrandReady(true)
  }, [])

  useEffect(() => {
    let cancelled = false
    fetch('/api/tenant-context', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { slug?: string | null } | null) => {
        if (cancelled || !data) return
        setResolvedTenantSlug(data.slug ?? null)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const tenantLabel = getTenantDisplayName(clientHostname, user?.company?.name, resolvedTenantSlug)

  const iconMap: Record<string, any> = {
    "Dashboard": BarChart3,
    "Employees": Users,
    "Team": Users,
    "Attendance": Clock,
    "My Attendance": Clock,
    "Leave Management": Calendar,
    "Payroll": DollarSign,
    "My Payroll": DollarSign,
    "Jobs": Briefcase,
    "Projects": FolderKanban,
    "Assets": Package,
    "Communication": MessageSquare,
    "Dev Test": ClipboardCheck,
    "Jobs API test": FlaskConical,
    "Settings": Settings,
    "Profile": User,
    "Reports": BarChart3,
  }

  const navigationItems = (() => {
    if (!user) return []
    const userRole = (user.role || 'EMPLOYEE') as keyof typeof import('@/lib/role-utils').ROLE_NAVIGATION_ITEMS
    // Hide feature-gated items until flags are loaded to avoid a brief flash
    // of unauthorized/disabled links right after login.
    const roleItems = getNavigationItemsForRole(userRole, isLoaded ? features : [])
    return roleItems.map(item => ({
      ...item,
      label: item.name,
      icon: iconMap[item.name] || BarChart3,
    }))
  })()

  const handleLogout = () => {
    logout()
    router.push("/login")
  }

  /** Match exact path or nested routes; exclude Jobs parent highlight on utility routes under /jobs/. */
  const isNavActive = (href: string) => {
    if (pathname === href) return true
    if (href.length <= 1) return false
    if (!pathname.startsWith(`${href}/`)) return false
    if (href === "/jobs") {
      const rest = pathname.slice("/jobs/".length)
      if (rest.startsWith("api-tester") || rest.startsWith("career-api-docs")) return false
    }
    return true
  }

  return (
    <div className="h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 flex-shrink-0">
        <div className="flex h-16 items-center justify-between px-4 lg:px-6">
          {/* Left Side */}
          <div className="flex items-center space-x-2">
            {/* Mobile Menu Button */}
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </Button>

            {/* Desktop Sidebar Toggle */}
            <Button variant="ghost" size="icon" className="hidden lg:flex" onClick={toggleCollapsed}>
              {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </Button>

            {/* Brand: theme-colored spinner + product name + tenant (slug / cookie, same source as x-tenant-slug) */}
            <Link
              href="/dashboard"
              aria-label="WorkSyncPro — dashboard home"
              className="flex min-w-0 max-w-[min(100%,18rem)] sm:max-w-md items-center gap-2 sm:gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <Loader2
                className="h-7 w-7 shrink-0 text-primary animate-spin"
                aria-hidden
              />
              <div className="flex min-w-0 flex-col gap-0 leading-tight sm:flex-row sm:items-baseline sm:gap-2">
                <span className="shrink-0 text-sm font-semibold tracking-tight text-foreground sm:text-base">
                  WorkSyncPro
                </span>
                {brandReady && tenantLabel !== 'WorkSyncPro' ? (
                  <span
                    className="truncate text-xs font-medium text-muted-foreground sm:border-l sm:border-border sm:pl-2 sm:text-sm"
                    title={tenantLabel}
                  >
                    {tenantLabel}
                  </span>
                ) : null}
              </div>
            </Link>
          </div>

          {/* Right Side */}
          <div className="flex items-center space-x-3">
            {/* Notifications — click bell for dropdown */}
            <NotificationsPopover />

            {/* User Menu */}
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                {/* Hide on mobile to avoid layout issues; mobile gets its own profile section in menu */}
                <Button
                  variant="ghost"
                  className="group hidden lg:flex h-auto items-center space-x-3 rounded-lg p-2 transition-colors hover:bg-muted data-[state=open]:bg-muted"
                >
                  <div className="text-right">
                    <p className="text-sm font-medium text-foreground transition-colors group-hover:text-primary group-data-[state=open]:text-primary">
                      {user?.firstName} {user?.lastName}
                    </p>
                    <p className="text-xs font-medium capitalize text-muted-foreground transition-colors group-hover:text-primary group-data-[state=open]:text-primary">
                      {user?.role}
                    </p>
                  </div>
                  <Avatar className="h-8 w-8 ring-offset-background transition-[box-shadow] group-hover:ring-2 group-hover:ring-primary/30 group-data-[state=open]:ring-2 group-data-[state=open]:ring-primary/30">
                    <AvatarImage src={user?.avatar || "/placeholder.svg"} />
                    <AvatarFallback>
                      {user?.firstName?.[0]}
                      {user?.lastName?.[0]}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>My Account</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/profile" className="flex items-center">
                    <User className="mr-2 h-4 w-4" />
                    Profile Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/settings" className="flex items-center">
                    <Settings className="mr-2 h-4 w-4" />
                    Preferences
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={handleLogout}>
                  <LogOut className="mr-2 h-4 w-4" />
                  Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

      </header>

       <div className="flex flex-1 min-h-0">
         {/* Desktop Sidebar */}
         <aside
           className={`hidden lg:flex flex-col fixed left-0 top-16 h-[calc(100vh-4rem)] bg-background border-r border-border transition-all duration-300 z-40 ${
             sidebarCollapsed ? "w-16" : "w-64"
           }`}
         >
           <div
             className={`shrink-0 border-b border-border ${sidebarCollapsed ? "px-2 py-3 flex justify-center" : "px-4 py-3"}`}
             title={tenantLabel}
           >
             {sidebarCollapsed ? (
               <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary text-sm font-bold leading-none">
                 {tenantLabel.charAt(0).toUpperCase()}
               </div>
             ) : (
               <p className="text-sm font-semibold text-foreground truncate">{tenantLabel}</p>
             )}
           </div>
           <nav className={`flex-1 min-h-0 overflow-y-auto ${sidebarCollapsed ? "p-2" : "p-4"} space-y-2`}>
             {navigationItems.map((item) => {
               const active = isNavActive(item.href)
               const isDevTest = item.href === "/dev-test"
               return (
               <Link
                 key={item.href}
                 href={item.href}
                 className={`flex items-center ${
                   sidebarCollapsed ? "justify-center px-3 py-2" : "space-x-3 px-3 py-2"
                 } rounded-lg text-sm font-medium transition-colors group relative ${
                   active
                     ? "bg-primary text-primary-foreground"
                     : isDevTest
                       ? "text-foreground ring-1 ring-primary/30 bg-gradient-to-br from-primary/12 via-background to-violet-500/5 hover:from-primary/18 hover:ring-primary/40"
                       : "text-muted-foreground hover:text-foreground hover:bg-muted"
                 }`}
                 title={sidebarCollapsed ? (isDevTest ? `${item.label} — flagship` : item.label) : undefined}
               >
                 <item.icon className="h-5 w-5 flex-shrink-0" />
                 {!sidebarCollapsed && (
                   <span className="flex flex-1 items-center gap-2 min-w-0">
                     <span className="truncate">{item.label}</span>
                     {isDevTest && (
                       <span
                         className={`ml-auto flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide flex-shrink-0 ${
                           active
                             ? "bg-primary-foreground/20 text-primary-foreground"
                             : "bg-violet-500/15 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300"
                         }`}
                       >
                         <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                         Flagship
                       </span>
                     )}
                     {item.href === '/assets' && (
                       <span className="ml-auto flex items-center gap-0.5 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-600 dark:bg-amber-400/15 dark:text-amber-400 flex-shrink-0">
                         <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                         New
                       </span>
                     )}
                   </span>
                 )}
               </Link>
             )})}
           </nav>
         </aside>

         {/* Main Content */}
         <main className={`flex-1 transition-all duration-300 ${sidebarCollapsed ? "lg:ml-16" : "lg:ml-64"} p-4 sm:p-6 lg:p-8 min-w-0 overflow-y-auto h-full`}>
           {children}
         </main>
       </div>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <>
          <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-30 lg:hidden" onClick={() => setMobileMenuOpen(false)} />
          <div className="fixed left-0 top-0 h-full w-80 max-w-[85vw] bg-background border-r border-border z-40 lg:hidden animate-in slide-in-from-left-4 duration-300 flex flex-col shadow-xl">

            {/* Mobile Header */}
            <div className="p-4 border-b border-border">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <span className="text-lg font-semibold">Menu</span>
                  <p className="text-xs text-muted-foreground truncate mt-0.5" title={tenantLabel}>
                    {tenantLabel}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>
            </div>

            {/* Mobile Navigation */}
            <nav className="flex flex-col space-y-2 p-4 flex-1 overflow-y-auto">
              {navigationItems.map((item) => {
                const active = isNavActive(item.href)
                const isDevTest = item.href === "/dev-test"
                return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? "bg-primary text-primary-foreground"
                      : isDevTest
                        ? "text-foreground ring-1 ring-primary/30 bg-gradient-to-br from-primary/12 via-background to-violet-500/5 hover:from-primary/18 hover:ring-primary/40"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  }`}
                >
                  <item.icon className="h-5 w-5 flex-shrink-0" />
                  <span className="flex-1 flex items-center gap-2 min-w-0 truncate">{item.label}</span>
                  {isDevTest && (
                    <span
                      className={`flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide flex-shrink-0 ${
                        active
                          ? "bg-primary-foreground/20 text-primary-foreground"
                          : "bg-violet-500/15 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300"
                      }`}
                    >
                      <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                      Flagship
                    </span>
                  )}
                  {item.href === '/assets' && (
                    <span className="flex items-center gap-0.5 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-600 dark:bg-amber-400/15 dark:text-amber-400 flex-shrink-0">
                      <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                      New
                    </span>
                  )}
                </Link>
              )})}
            </nav>

            {/* Mobile User Profile Section - Moved to bottom */}
            <div className="p-4 border-t border-border mt-auto">
              <div className="flex items-center gap-3 mb-3">
                <Avatar className="h-10 w-10">
                  <AvatarImage src={user?.avatar || "/placeholder.svg"} />
                  <AvatarFallback>
                    {user?.firstName?.[0]}
                    {user?.lastName?.[0]}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{user?.firstName} {user?.lastName}</p>
                  <p className="text-xs text-muted-foreground capitalize truncate">{user?.role}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 mb-3">
                <Link href="/profile" onClick={() => setMobileMenuOpen(false)} className="text-sm px-3 py-2 rounded-md bg-primary/10 hover:bg-primary/20 text-primary text-center transition-colors duration-200 font-medium">
                  Profile
                </Link>
                <Link href="/settings" onClick={() => setMobileMenuOpen(false)} className="text-sm px-3 py-2 rounded-md bg-primary/10 hover:bg-primary/20 text-primary text-center transition-colors duration-200 font-medium">
                  Settings
                </Link>
              </div>
              <Button
                size="sm"
                variant="default"
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
                onClick={() => { setMobileMenuOpen(false); handleLogout() }}
              >
                <LogOut className="h-4 w-4 mr-2" />
                Logout
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
