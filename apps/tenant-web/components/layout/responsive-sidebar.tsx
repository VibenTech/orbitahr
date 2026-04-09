"use client"

import type React from "react"

import { useState } from "react"
import Link from "next/link"
import { useRouter, usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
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
  TestTube,
  Bell,
  Search,
  Menu,
  X,
  BarChart3,
  LogOut,
  User,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"
import { useAuthStore } from "@/lib/stores/auth-store"
import { useNavigationStore } from "@/lib/stores/navigation-store"
import { getNavigationItemsForRole } from "@/lib/role-utils"
import { useTenantFeatures } from "@/hooks/use-feature-flag"
import { NotificationModal, useNotifications } from "@/components/ui/notification-modal"

interface DashboardLayoutProps {
  children: React.ReactNode
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const router = useRouter()
  const pathname = usePathname()
  const { user, logout } = useAuthStore()
  const { sidebarOpen, sidebarCollapsed, toggleSidebar, toggleCollapsed } = useNavigationStore()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { notifications, unreadCount, markAsRead, markAllAsRead, deleteNotification } = useNotifications()
  const { features, isLoaded } = useTenantFeatures()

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
    "Communication": MessageSquare,
    "Dev Test": TestTube,
    "Settings": Settings,
    "Profile": User,
    "Reports": BarChart3,
  }

  const navigationItems = (() => {
    if (!user) return []
    const userRole = (user.role || 'EMPLOYEE') as keyof typeof import('@/lib/role-utils').ROLE_NAVIGATION_ITEMS
    // Pass null until features are loaded so no items are hidden during hydration
    const roleItems = getNavigationItemsForRole(userRole, isLoaded ? features : null)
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

  const isActive = (href: string) => pathname === href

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

            {/* Logo */}
            <Link href="/dashboard" className="flex items-center space-x-2">
              <img 
                src="/logo.png" 
                alt="WorkSyncPro" 
                className="h-8 w-auto"
              />
            </Link>
          </div>

          {/* Right Side */}
          <div className="flex items-center space-x-3">
            {/* Notifications */}
            <NotificationModal
              notifications={notifications}
              onMarkAsRead={markAsRead}
              onMarkAllAsRead={markAllAsRead}
              onDelete={deleteNotification}
              unreadCount={unreadCount}
            />

            {/* User Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                {/* Hide on mobile to avoid layout issues; mobile gets its own profile section in menu */}
                <Button variant="ghost" className="hidden lg:flex items-center space-x-3 h-auto p-2">
                  <div className="text-right">
                    <p className="text-sm font-medium text-foreground">
                      {user?.firstName} {user?.lastName}
                    </p>
                    <p className="text-xs text-muted-foreground capitalize">{user?.role}</p>
                  </div>
                  <Avatar className="h-8 w-8">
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
                  <Link href="/settings/profile" className="flex items-center">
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
                <DropdownMenuItem onClick={handleLogout} className="text-destructive">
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
           <nav className={`flex-1 ${sidebarCollapsed ? "p-2" : "p-4"} space-y-2`}>
             {navigationItems.map((item) => (
               <Link
                 key={item.href}
                 href={item.href}
                 className={`flex items-center ${
                   sidebarCollapsed ? "justify-center px-3 py-2" : "space-x-3 px-3 py-2"
                 } rounded-lg text-sm font-medium transition-colors group relative ${
                   isActive(item.href)
                     ? "bg-primary text-primary-foreground"
                     : "text-muted-foreground hover:text-foreground hover:bg-muted"
                 }`}
                 title={sidebarCollapsed ? item.label : undefined}
               >
                 <item.icon className="h-5 w-5 flex-shrink-0" />
                 {!sidebarCollapsed && <span>{item.label}</span>}
               </Link>
             ))}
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
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span className="text-lg font-semibold">Menu</span>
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
              {navigationItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center space-x-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive(item.href)
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  }`}
                >
                  <item.icon className="h-5 w-5" />
                  <span>{item.label}</span>
                </Link>
              ))}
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
                <Link href="/settings/profile" onClick={() => setMobileMenuOpen(false)} className="text-sm px-3 py-2 rounded-md bg-primary/10 hover:bg-primary/20 text-primary text-center transition-colors duration-200 font-medium">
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
