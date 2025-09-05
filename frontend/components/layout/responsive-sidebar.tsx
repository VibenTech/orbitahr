"use client"

import React, { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { useUser, useLogout } from "@/lib/stores/auth-store"
import { useNavigationItems, useSetUserRole } from "@/lib/stores/navigation-store"
import { useIsMobile } from "@/hooks/use-mobile"
import { useIsTablet, useIsMobileOrTablet } from "@/hooks/use-tablet"
import { 
  getRoleDisplayName, 
  getRoleBadgeColor 
} from "@/lib/role-utils"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  User,
  Settings,
  LogOut,
} from "lucide-react"
import { MobileSidebarProvider } from "./header-with-sidebar"

interface ResponsiveSidebarProps {
  children: React.ReactNode
}

function ResponsiveSidebarContent({ onNavigate, onToggle }: { onNavigate?: () => void; onToggle?: () => void }) {
  const user = useUser()
  const logout = useLogout()
  const navigationItems = useNavigationItems()
  const pathname = usePathname()

  if (!user) return null

  return (
    <>
      <SidebarHeader className="border-b">
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center space-x-2">
            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
              <span className="text-primary-foreground font-serif font-bold text-lg">W</span>
            </div>
            <div className="group-data-[collapsible=icon]:hidden">
              <span className="font-serif font-bold text-xl">WorkSyncPro</span>
            </div>
          </div>
          {onToggle && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onToggle}
              className="h-8 w-8 group-data-[collapsible=icon]:hidden"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 15 15"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M1.5 3C1.22386 3 1 3.22386 1 3.5C1 3.77614 1.22386 4 1.5 4H13.5C13.7761 4 14 3.77614 14 3.5C14 3.22386 13.7761 3 13.5 3H1.5ZM1 7.5C1 7.22386 1.22386 7 1.5 7H13.5C13.7761 7 14 7.22386 14 7.5C14 7.77614 13.7761 8 13.5 8H1.5C1.22386 8 1 7.77614 1 7.5ZM1 11.5C1 11.2239 1.22386 11 1.5 11H13.5C13.7761 11 14 11.2239 14 11.5C14 11.7761 13.7761 12 13.5 12H1.5C1.22386 12 1 11.7761 1 11.5Z"
                  fill="currentColor"
                  fillRule="evenodd"
                  clipRule="evenodd"
                />
              </svg>
            </Button>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="group-data-[collapsible=icon]:hidden">
            Navigation
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navigationItems.map((item) => {
                const isActive = pathname === item.href
                return (
                  <SidebarMenuItem key={item.name}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      tooltip={item.name}
                    >
                      <Link href={item.href} onClick={onNavigate}>
                        <item.icon className="h-4 w-4" />
                        <span className="group-data-[collapsible=icon]:hidden">
                          {item.name}
                        </span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t">
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  size="lg"
                  className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                >
                  <Avatar className="h-8 w-8 rounded-lg">
                    <AvatarImage src={user.avatar || "/placeholder.svg"} />
                    <AvatarFallback className="rounded-lg">
                      {user.firstName[0]}
                      {user.lastName[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
                    <span className="truncate font-semibold">
                      {user.firstName} {user.lastName}
                    </span>
                    <span className="truncate text-xs">
                      <Badge 
                        variant="secondary" 
                        className={cn("text-xs", getRoleBadgeColor(user.role))}
                      >
                        {getRoleDisplayName(user.role)}
                      </Badge>
                    </span>
                  </div>
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-lg"
                side="bottom"
                align="end"
                sideOffset={4}
              >
                <DropdownMenuLabel className="p-0 font-normal">
                  <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                    <Avatar className="h-8 w-8 rounded-lg">
                      <AvatarImage src={user.avatar || "/placeholder.svg"} />
                      <AvatarFallback className="rounded-lg">
                        {user.firstName[0]}
                        {user.lastName[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div className="grid flex-1 text-left text-sm leading-tight">
                      <span className="truncate font-semibold">
                        {user.firstName} {user.lastName}
                      </span>
                      <span className="truncate text-xs">
                        {user.email}
                      </span>
                    </div>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/profile" onClick={onNavigate}>
                    <User className="mr-2 h-4 w-4" />
                    Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/settings" onClick={onNavigate}>
                    <Settings className="mr-2 h-4 w-4" />
                    Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout}>
                  <LogOut className="mr-2 h-4 w-4" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </>
  )
}

function MobileSidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const user = useUser()
  const logout = useLogout()
  const navigationItems = useNavigationItems()
  const pathname = usePathname()

  // Debug logging
  console.log('MobileSidebarContent - user:', user)
  console.log('MobileSidebarContent - navigationItems:', navigationItems)

  if (!user) {
    console.log('MobileSidebarContent - No user, returning null')
    return null
  }

  return (
    <>
      {/* Header */}
      <div className="flex h-16 items-center px-6 border-b">
        <div className="flex items-center space-x-2">
          <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
            <span className="text-primary-foreground font-serif font-bold text-lg">W</span>
          </div>
          <span className="font-serif font-bold text-xl">WorkSyncPro</span>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 py-6 space-y-2">
        {navigationItems.map((item) => {
          const isActive = pathname === item.href
          return (
            <Link
              key={item.name}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center space-x-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              )}
            >
              <item.icon className="h-5 w-5" />
              <span>{item.name}</span>
            </Link>
          )
        })}
      </nav>

      {/* User Profile */}
      <div className="p-4 border-t">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="w-full justify-start p-2 h-auto">
              <div className="flex items-center space-x-3">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={user.avatar || "/placeholder.svg"} />
                  <AvatarFallback>
                    {user.firstName[0]}
                    {user.lastName[0]}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 text-left">
                  <p className="text-sm font-medium">
                    {user.firstName} {user.lastName}
                  </p>
                  <Badge variant="secondary" className={cn("text-xs", getRoleBadgeColor(user.role))}>
                    {getRoleDisplayName(user.role)}
                  </Badge>
                </div>
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>My Account</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/profile" onClick={onNavigate}>
                <User className="mr-2 h-4 w-4" />
                Profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/settings" onClick={onNavigate}>
                <Settings className="mr-2 h-4 w-4" />
                Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={logout}>
              <LogOut className="mr-2 h-4 w-4" />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </>
  )
}

export function ResponsiveSidebar({ children }: ResponsiveSidebarProps) {
  const isMobile = useIsMobile()
  const isTablet = useIsTablet()
  const isMobileOrTablet = useIsMobileOrTablet()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [desktopOpen, setDesktopOpen] = useState(false)
  const user = useUser()
  const setUserRole = useSetUserRole()

  // Set user role in navigation store when user is loaded
  useEffect(() => {
    console.log('ResponsiveSidebar - user:', user)
    console.log('ResponsiveSidebar - user role:', user?.role)
    if (user?.role) {
      console.log('ResponsiveSidebar - Setting user role:', user.role)
      setUserRole(user.role)
    }
  }, [user?.role, setUserRole])

  // Listen for custom toggle events from header
  useEffect(() => {
    const handleToggleSidebar = () => {
      if (!isMobileOrTablet) {
        setDesktopOpen(prev => !prev)
      }
    }

    window.addEventListener('toggle-sidebar', handleToggleSidebar)
    return () => window.removeEventListener('toggle-sidebar', handleToggleSidebar)
  }, [isMobileOrTablet])

  // For mobile and tablet (up to 1023px), use the mobile-style layout with hamburger button
  if (isMobileOrTablet) {
    return (
      <MobileSidebarProvider value={{ setMobileOpen }}>
        <div className="flex h-screen">
          {/* Mobile/Tablet Sidebar Sheet */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetContent side="left" className="p-0 w-80">
              <SheetHeader className="sr-only">
                <SheetTitle>Navigation</SheetTitle>
                <SheetDescription>Navigate through the application</SheetDescription>
              </SheetHeader>
              <div className="flex h-full flex-col">
                <MobileSidebarContent onNavigate={() => setMobileOpen(false)} />
              </div>
            </SheetContent>
          </Sheet>

          {/* Main Content */}
          <main className="flex-1 flex flex-col">
            <div className="pt-4">
              {children}
            </div>
          </main>
        </div>
      </MobileSidebarProvider>
    )
  }

  // For desktop (1024px and above), use the collapsible sidebar
  return (
    <SidebarProvider 
      open={desktopOpen}
      onOpenChange={(open) => {
        // Only allow opening/closing via explicit toggle - prevent outside clicks
        setDesktopOpen(open)
      }}
    >
      <Sidebar 
        variant="inset" 
        collapsible="icon"
        className="border-r"
      >
        <ResponsiveSidebarContent onToggle={() => setDesktopOpen(!desktopOpen)} />
      </Sidebar>
      <main className="flex-1 pt-4">
        {children}
      </main>
    </SidebarProvider>
  )
}
