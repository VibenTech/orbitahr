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

interface DashboardLayoutProps {
  children: React.ReactNode
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const router = useRouter()
  const pathname = usePathname()
  const { user, logout } = useAuthStore()
  const { sidebarOpen, sidebarCollapsed, toggleSidebar, toggleCollapsed } = useNavigationStore()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const navigationItems = [
    { icon: BarChart3, label: "Dashboard", href: "/dashboard" },
    { icon: Users, label: "Employees", href: "/employees" },
    { icon: Clock, label: "Attendance", href: "/attendance" },
    { icon: FolderKanban, label: "Projects", href: "/projects" },
    { icon: MessageSquare, label: "Communication", href: "/communication" },
    { icon: Calendar, label: "Leave Management", href: "/leave" },
    { icon: DollarSign, label: "Payroll", href: "/payroll" },
    { icon: Briefcase, label: "Jobs", href: "/jobs" },
    { icon: TestTube, label: "Dev Test", href: "/dev-test" },
    { icon: Settings, label: "Settings", href: "/settings" },
  ]

  const handleLogout = () => {
    logout()
    router.push("/login")
  }

  const isActive = (href: string) => pathname === href

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="flex h-16 items-center px-4 lg:px-6">
          {/* Mobile Menu Button */}
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </Button>

          {/* Desktop Sidebar Toggle */}
          <Button variant="ghost" size="icon" className="hidden lg:flex mr-2" onClick={toggleCollapsed}>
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

          {/* Search Bar */}
          <div className="flex-1 flex items-center justify-center px-6 max-w-md mx-auto">
            <div className="w-full relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <input
                type="text"
                placeholder="Search employees, projects, or documents..."
                className="w-full pl-10 pr-4 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary text-sm transition-all duration-200"
              />
            </div>
          </div>

          {/* Right Side */}
          <div className="flex items-center space-x-3">
            {/* Notifications */}
            <Button variant="ghost" size="icon" className="relative hover:bg-muted/50 transition-colors duration-200">
              <Bell className="h-5 w-5" />
              <Badge className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs bg-primary text-primary-foreground">
                3
              </Badge>
            </Button>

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

      <div className="flex">
        {/* Desktop Sidebar */}
        <aside
          className={`hidden lg:flex flex-col fixed left-0 top-16 h-[calc(100vh-4rem)] bg-background border-r border-border transition-all duration-300 ${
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
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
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
        <main className={`flex-1 transition-all duration-300 ${sidebarCollapsed ? "lg:ml-16" : "lg:ml-64"} p-6 lg:p-8`}>
          {children}
        </main>
      </div>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <>
          <div className="fixed inset-0 bg-black bg-opacity-50 z-30 lg:hidden" onClick={() => setMobileMenuOpen(false)} />
          <div className="fixed left-0 top-0 h-full w-80 max-w-[85vw] bg-background border-r border-border z-40 lg:hidden animate-in slide-in-from-left-4 duration-300">

            {/* Mobile Header */}
            <div className="p-4 border-b border-border">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-2">
                  <img 
                    src="/logo.png" 
                    alt="WorkSyncPro" 
                    className="h-8 w-auto"
                  />
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>
              
              {/* Mobile Search Bar */}
              <div className="relative mb-3">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                <input
                  type="text"
                  placeholder="Search employees, projects, or documents..."
                  className="w-full pl-10 pr-4 py-2 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary text-sm transition-all duration-200"
                />
              </div>
              
              {/* Mobile Notifications */}
              <div className="flex items-center justify-end">
                <Button variant="ghost" size="icon" className="relative hover:bg-muted/50 transition-colors duration-200">
                  <Bell className="h-5 w-5" />
                  <Badge className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs bg-primary text-primary-foreground">
                    3
                  </Badge>
                </Button>
              </div>
            </div>

            {/* Mobile User Profile Section */}
            <div className="p-4 border-b border-border">
              <div className="flex items-center gap-3">
                <Avatar className="h-9 w-9">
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
                <Button
                  size="sm"
                  variant="default"
                  className="bg-primary hover:bg-primary/90 text-primary-foreground"
                  onClick={() => { setMobileMenuOpen(false); handleLogout() }}
                >
                  <LogOut className="h-4 w-4 mr-1" />
                  Logout
                </Button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link href="/settings/profile" onClick={() => setMobileMenuOpen(false)} className="text-sm px-3 py-2 rounded-md bg-primary/10 hover:bg-primary/20 text-primary text-center transition-colors duration-200 font-medium">
                  Profile
                </Link>
                <Link href="/settings" onClick={() => setMobileMenuOpen(false)} className="text-sm px-3 py-2 rounded-md bg-primary/10 hover:bg-primary/20 text-primary text-center transition-colors duration-200 font-medium">
                  Settings
                </Link>
              </div>
            </div>

            {/* Mobile Navigation */}
            <nav className="flex flex-col space-y-2 p-4">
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
          </div>
        </>
      )}
    </div>
  )
}
