"use client"

import type React from "react"
import type { LucideIcon } from "lucide-react"

import { useState, useEffect, useLayoutEffect, useMemo } from "react"
import Link from "next/link"
import { useRouter, usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar"
import {
  Users,
  Clock,
  FolderKanban,
  MessageSquare,
  Calendar,
  DollarSign,
  Briefcase,
  Settings,
  BarChart3,
  LogOut,
  User,
  Package,
  ClipboardCheck,
  FlaskConical,
  Vault,
  Megaphone,
  Shield,
  HeartPulse,
  CalendarClock,
  CalendarCheck,
  GitBranch,
  Network,
  ClipboardList,
  UserX,
  UserPlus2,
  Award,
  Gift,
  Bell,
  FileText,
  ChevronRight,
} from "lucide-react"
import { useAuthStore } from "@/lib/stores/auth-store"
import { useNavigationStore } from "@/lib/stores/navigation-store"
import { getNavigationItemsForRole, toUserRole } from "@/lib/role-utils"
import { useTenantFeatures } from "@/hooks/use-feature-flag"
import { NotificationsPopover } from "@/components/layout/notifications-popover"
import { getTenantDisplayName } from "@/lib/tenant-display-name"
import { groupNavItemsForSidebar } from "@/lib/nav-sidebar-groups"
import { sidebarCategoryI18nKey, sidebarItemI18nKey } from "@/lib/nav-i18n"
import { OfflineBanner } from "@/components/pwa/offline-banner"
import { PendingLeaveSyncBanner } from "@/components/pwa/pending-leave-sync-banner"
import { PageTransition } from "@/components/motion/page-transition"
import { apiClient } from "@/lib/api"
import { LanguageSwitcher } from "@/components/layout/language-switcher"
import { ModeToggle } from "@/components/layout/mode-toggle"
import { useTranslation } from "react-i18next"
import { ClientOnly } from "@/components/client-only"

interface DashboardLayoutProps {
  children: React.ReactNode
}

type NavItem = {
  name: string
  href: string
  label: string
  icon: LucideIcon
}

type NavGroup = ReturnType<typeof groupNavItemsForSidebar<NavItem>>[number]

/** SidebarTrigger with aria-expanded from provider (desktop open vs mobile sheet). */
function DashboardHeaderSidebarToggle({ className }: { className?: string }) {
  const { open, openMobile, isMobile } = useSidebar()
  const expanded = isMobile ? openMobile : open
  return <SidebarTrigger className={className} aria-expanded={expanded} />
}

function CategoryIconBadge({
  icon: Icon,
  color,
  colorMix,
}: {
  icon: LucideIcon
  color: string
  colorMix: string
}) {
  return (
    <span
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
      style={{ background: colorMix, color }}
    >
      <Icon className="h-4 w-4" />
    </span>
  )
}

function DashboardSidebarNav({
  grouped,
  isNavActive,
}: {
  grouped: NavGroup[]
  isNavActive: (href: string) => boolean
}) {
  const { isMobile, state, setOpenMobile } = useSidebar()
  const { t } = useTranslation()

  const closeMobile = () => {
    if (isMobile) setOpenMobile(false)
  }

  const isCollapsed = state === "collapsed"

  const categoryHeaders: Record<string, string> = {
    "core-hr": "PEOPLE",
    "time-leave": "TIME & LEAVE",
    "payroll": "PAY & BENEFITS",
    "talent": "TALENT & PERFORMANCE",
    "recruitment": "RECRUITMENT",
    "productivity": "PRODUCTIVITY",
    "analytics": "MORE",
  }

  return (
    <SidebarContent className="gap-4 overflow-x-hidden py-3 px-2">
      {/* PINNED Category Header */}
      {!isCollapsed && (
        <div className="px-2.5 py-1.5 flex items-center justify-between text-[11px] font-bold text-[#94A3B8] tracking-[0.06em] uppercase">
          <span>PINNED</span>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="cursor-pointer hover:stroke-foreground transition-colors">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </div>
      )}

      {grouped.map((group) => {
        const headerText = categoryHeaders[group.categoryId] || group.label.toUpperCase()

        return (
          <div key={group.categoryId} className="flex flex-col gap-0.5">
            {/* Category header */}
            {!isCollapsed && (
              <div className="px-2.5 py-1.5 text-[11px] font-bold text-[#94A3B8] tracking-[0.06em] uppercase">
                {headerText}
              </div>
            )}

            {/* List of items in category */}
            <div className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const ItemIcon = item.icon
                const active = isNavActive(item.href)
                const translatedLabel = t(sidebarItemI18nKey(item.name), item.label)

                // Render queue badges matching design document (Payroll has 2, Leave has 4)
                let badgeCount = 0
                if (item.name === "Payroll" || item.name === "My Payroll") badgeCount = 2
                if (item.name === "Leave Management" || item.name === "Leave") badgeCount = 4

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={closeMobile}
                    className={cn(
                      "flex items-center gap-2.5 p-2 rounded-lg text-[13.5px] font-medium transition-colors cursor-pointer relative",
                      active
                        ? "bg-[#EFF6FF] text-[#1D4ED8] font-semibold dark:bg-primary/10 dark:text-[#60A5FA]"
                        : "text-[#334155] dark:text-[#8CA0BE] hover:bg-[#F1F5F9] dark:hover:bg-[#131C2E]",
                      isCollapsed ? "justify-center px-0 py-2.5" : "px-2.5"
                    )}
                    title={isCollapsed ? translatedLabel : undefined}
                  >
                    {/* Active Left Indicator Bar */}
                    {active && !isCollapsed && (
                      <span className="absolute left-[-10px] top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#2563EB]" />
                    )}

                    {/* Icon */}
                    <ItemIcon
                      className={cn(
                        "h-4 w-4 shrink-0 transition-colors",
                        active ? "text-[#1D4ED8] dark:text-[#60A5FA]" : "text-[#64748B] dark:text-[#8CA0BE]"
                      )}
                    />

                    {/* Label */}
                    {!isCollapsed && <span className="truncate">{translatedLabel}</span>}

                    {/* Badge count (queues) */}
                    {badgeCount > 0 && !isCollapsed && (
                      <span className="ml-auto text-[11px] font-bold text-[#B45309] dark:text-[#FBBF24] bg-[#FFFBEB] dark:bg-[#FFFBEB]/10 border border-[#FDE68A] dark:border-[#FDE68A]/20 px-1.5 rounded-full tabular-nums">
                        {badgeCount}
                      </span>
                    )}
                  </Link>
                )
              })}
            </div>
          </div>
        )
      })}
    </SidebarContent>
  )
}

function SidebarMobileAccount() {
  const router = useRouter()
  const { user, logout } = useAuthStore()
  const { isMobile, setOpenMobile } = useSidebar()
  const { t } = useTranslation()

  if (!isMobile) return null

  const handleLogout = () => {
    logout()
    setOpenMobile(false)
    router.push("/login")
  }

  return (
    <SidebarFooter className="border-t border-sidebar-border p-4">
      <div className="flex items-center gap-3 mb-3">
        <Avatar className="h-10 w-10">
          <AvatarImage
            src={user?.avatarUrl || user?.avatar || "/placeholder.svg"}
            alt={user ? `${user.firstName} ${user.lastName} avatar` : "User avatar"}
          />
          <AvatarFallback>
            {user?.firstName?.[0]}
            {user?.lastName?.[0]}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">
            {user?.firstName} {user?.lastName}
          </p>
          <p className="text-xs text-muted-foreground capitalize truncate">{user?.role}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 mb-3">
        <Link
          href="/profile"
          onClick={() => setOpenMobile(false)}
          className="text-sm px-3 py-2 rounded-md bg-sidebar-accent/60 hover:bg-sidebar-accent text-sidebar-accent-foreground text-center transition-colors font-medium"
        >
          {t("common.profile")}
        </Link>
        <Link
          href="/settings"
          onClick={() => setOpenMobile(false)}
          className="text-sm px-3 py-2 rounded-md bg-sidebar-accent/60 hover:bg-sidebar-accent text-sidebar-accent-foreground text-center transition-colors font-medium"
        >
          {t("common.settings")}
        </Link>
      </div>
      <Button
        size="sm"
        variant="default"
        className="w-full"
        onClick={handleLogout}
      >
        <LogOut className="h-4 w-4 mr-2" />
        {t("common.logout")}
      </Button>
    </SidebarFooter>
  )
}

function SidebarDesktopFooter() {
  const { isMobile, state, toggleSidebar } = useSidebar()

  if (isMobile) return null

  const isCollapsed = state === "collapsed"

  return (
    <SidebarFooter className="p-2 gap-2 mt-auto">
      {/* Orbit AI Card (only when expanded) */}
      {!isCollapsed && (
        <div className="mx-1 p-3 rounded-xl bg-gradient-to-br from-[#EFF6FF] to-white border border-[#BFDBFE] flex gap-2.5 items-start cursor-pointer hover:border-[#93C5FD] transition-colors">
          <div className="w-[26px] h-[26px] rounded-lg bg-primary flex items-center justify-center flex-none">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3l1.9 5.7L19.6 10l-5.7 1.9L12 17.6l-1.9-5.7L4.4 10l5.7-1.9z" />
            </svg>
          </div>
          <div>
            <div className="font-semibold text-[12.5px] text-[#1D4ED8] leading-tight">Orbit AI</div>
            <div className="text-[11px] text-muted-foreground leading-normal mt-1">7 approvals can be auto-cleared. Review?</div>
          </div>
        </div>
      )}

      {/* Collapse Toggle */}
      <button
        onClick={toggleSidebar}
        className={cn(
          "flex items-center gap-2.5 p-2 rounded-lg text-muted-foreground hover:text-foreground text-[12.5px] transition-colors cursor-pointer w-full mt-1",
          isCollapsed ? "justify-center" : "px-2.5"
        )}
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={cn("transition-transform duration-200", isCollapsed && "rotate-180")}
        >
          <path d="M11 17l-5-5 5-5M18 17l-5-5 5-5" />
        </svg>
        {!isCollapsed && <span>Collapse</span>}
      </button>
    </SidebarFooter>
  )
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const router = useRouter()
  const pathname = usePathname()
  const { user, logout } = useAuthStore()
  const { sidebarCollapsed, toggleCollapsed } = useNavigationStore()
  const { features, isLoaded } = useTenantFeatures()
  const [resolvedTenantSlug, setResolvedTenantSlug] = useState<string | null>(null)
  const [clientHostname, setClientHostname] = useState("")
  const [brandReady, setBrandReady] = useState(false)
  const [tenantSettings, setTenantSettings] = useState<{ name: string; logoUrl: string | null } | null>(null)
  const { t } = useTranslation()
  const [searchOpen, setSearchOpen] = useState(false)

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setSearchOpen((open) => !open)
      }
    }
    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [])

  useLayoutEffect(() => {
    setClientHostname(window.location.hostname)
    setBrandReady(true)
  }, [])

  useEffect(() => {
    let cancelled = false
    fetch("/api/tenant-context", { credentials: "same-origin" })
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

  useEffect(() => {
    let cancelled = false
    
    const fetchSettings = () => {
      apiClient.getTenantSettings()
        .then((res) => {
          if (cancelled || !res.success || !res.data) return
          setTenantSettings(res.data)
        })
        .catch(() => {})
    }

    fetchSettings()

    if (typeof window !== "undefined") {
      window.addEventListener("tenant-settings-updated", fetchSettings)
    }

    return () => {
      cancelled = true
      if (typeof window !== "undefined") {
        window.removeEventListener("tenant-settings-updated", fetchSettings)
      }
    }
  }, [])
 
  const tenantLabel = tenantSettings?.name || getTenantDisplayName(clientHostname, user?.company?.name, resolvedTenantSlug)

  const iconMap: Record<string, LucideIcon> = {
    Dashboard: BarChart3,
    Employees: Users,
    Team: Users,
    Attendance: Clock,
    "My Attendance": Clock,
    "Leave Management": Calendar,
    Payroll: DollarSign,
    "My Payroll": DollarSign,
    Jobs: Briefcase,
    Projects: FolderKanban,
    Assets: Package,
    Communication: MessageSquare,
    "My documents": Vault,
    "Company Policies": FileText,
    "Dev Test": ClipboardCheck,
    "Jobs API test": FlaskConical,
    Settings: Settings,
    Profile: User,
    Reports: BarChart3,
    Announcements: Megaphone,
    "Audit Log": Shield,
    "Team pulse": HeartPulse,
    Wellness: HeartPulse,
    Schedules: CalendarClock,
    "My schedule": CalendarClock,
    "Overtime Approval": CalendarClock,
    Succession: GitBranch,
    "Workforce Planning": BarChart3,
    "Org chart": Network,
    "Performance reviews": ClipboardList,
    Offboarding: UserX,
    Onboarding: UserPlus2,
    Recognition: Award,
    "My Interviews": CalendarCheck,
    Benefits: Gift,
    Expenses: DollarSign,
    "Leave Encashment": DollarSign,
    Compliance: Shield,
    Analytics: BarChart3,
    Timesheet: ClipboardList,
    Disciplinary: Shield,
    Notifications: Bell,
  }

  const navigationItems: NavItem[] = (() => {
    if (!user) return []
    const roleItems = getNavigationItemsForRole(user.isSuperAdmin === true, isLoaded ? features : [], user.permissions)
    return roleItems.map((item) => ({
      ...item,
      label: item.name,
      icon: iconMap[item.name] || BarChart3,
    }))
  })()

  const groupedNav = useMemo(() => groupNavItemsForSidebar(navigationItems), [navigationItems])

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
    <ClientOnly>
      <div className="h-screen w-screen max-w-full overflow-hidden bg-background flex flex-col">
        <SidebarProvider
          open={!sidebarCollapsed}
          onOpenChange={(open) => {
            const wantCollapsed = !open
            if (wantCollapsed !== sidebarCollapsed) toggleCollapsed()
          }}
          className="flex flex-1 flex-col min-h-0 w-full gap-0"
        >
          {/* Top bar */}
          <header className="sticky top-0 z-50 w-full h-14 border-b border-[#E2E8F0] dark:border-[#24304A] bg-[#FFFFFF] dark:bg-[#131C2E] flex-shrink-0 flex items-center px-4">
            <div className="flex w-full items-center justify-between">
              {/* Left Logo block */}
              <div className="flex items-center gap-4">
                <DashboardHeaderSidebarToggle className="shrink-0" />

                <Link
                  href="/dashboard"
                  aria-label="OrbitaHR — dashboard home"
                  className="flex items-center gap-2 rounded-md outline-none"
                >
                  <svg width="22" height="22" viewBox="0 0 26 26" fill="none" className="text-primary">
                    <circle cx="13" cy="13" r="5" fill="currentColor"></circle>
                    <ellipse cx="13" cy="13" rx="11" ry="4.5" stroke="currentColor" strokeWidth="1.6" transform="rotate(-24 13 13)" className="opacity-70"></ellipse>
                  </svg>
                  <span className="text-base font-bold tracking-tight text-foreground sm:text-base leading-none">
                    Orbita<span className="text-primary">HR</span>
                  </span>
                </Link>
              </div>

              {/* Search jump bar (Center) */}
              <div
                onClick={() => setSearchOpen(true)}
                className="hidden md:flex items-center gap-2.5 h-9 px-3 border border-[#E2E8F0] dark:border-[#24304A] bg-[#F8FAFC] dark:bg-[#0B1120] rounded-[9px] w-[340px] text-[#94A3B8] cursor-pointer hover:border-[#CBD5E1] dark:hover:border-border transition-colors"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0">
                  <circle cx="11" cy="11" r="8" />
                  <path d="M21 21l-4.35-4.35" />
                </svg>
                <span className="text-[13.5px] flex-1 text-left">Search or jump to…</span>
                <kbd className="text-[11px] border border-[#E2E8F0] dark:border-[#24304A] bg-background px-1.5 py-0.5 rounded-[5px] font-mono text-[#64748B] dark:text-[#8CA0BE] leading-none shrink-0">
                  ⌘K
                </kbd>
              </div>

              {/* Right Side buttons */}
              <div className="flex items-center gap-3">
                {/* Orbit AI Badge */}
                <div
                  className="h-[34px] px-3.5 rounded-[9px] bg-[#EFF6FF] dark:bg-primary/10 border border-[#BFDBFE] dark:border-primary/20 flex items-center gap-2 text-[#1D4ED8] dark:text-[#60A5FA] text-xs font-semibold cursor-pointer hover:bg-[#DBEAFE] dark:hover:bg-primary/20 transition-colors shrink-0"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                    <path d="M12 3l1.9 5.7L19.6 10l-5.7 1.9L12 17.6l-1.9-5.7L4.4 10l5.7-1.9z" />
                  </svg>
                  <span>Orbit AI</span>
                </div>

                {/* Notifications & Language/Mode selectors */}
                <LanguageSwitcher />
                <ModeToggle />
                <NotificationsPopover />

                {/* Profile dropblock */}
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger asChild>
                    <button
                      className="flex items-center gap-2.5 h-[38px] pl-3 pr-1.5 rounded-[9px] border border-transparent hover:bg-[#F1F5F9] dark:hover:bg-[#131C2E] cursor-pointer transition-colors outline-none"
                    >
                      <div className="text-right hidden sm:block">
                        <div className="text-[12.5px] font-semibold text-foreground leading-tight">
                          {tenantLabel}
                        </div>
                        <div className="text-[11px] text-muted-foreground leading-tight mt-0.5 capitalize">
                          {user?.role?.toLowerCase()} · {user?.firstName} {user?.lastName?.[0]}.
                        </div>
                      </div>
                      <div className="w-[30px] h-[30px] rounded-full bg-[#DBEAFE] dark:bg-primary/20 text-[#1D4ED8] dark:text-[#60A5FA] text-[11px] font-bold flex items-center justify-center shrink-0">
                        {user?.firstName?.[0]}{user?.lastName?.[0]}
                      </div>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel>{t("common.my_account")}</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link href="/profile" className="flex items-center">
                        <User className="mr-2 h-4 w-4" />
                        {t("common.profile_settings")}
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/settings" className="flex items-center">
                        <Settings className="mr-2 h-4 w-4" />
                        {t("common.preferences")}
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onClick={handleLogout}>
                      <LogOut className="mr-2 h-4 w-4" />
                      {t("common.sign_out")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </header>

          <PendingLeaveSyncBanner />

          <div className="flex flex-1 min-h-0 w-full overflow-hidden">
            <Sidebar
              collapsible="icon"
              className="z-40 overflow-x-hidden md:top-16 md:h-[calc(100vh-4rem)] md:!bottom-auto"
            >
              <DashboardSidebarNav grouped={groupedNav} isNavActive={isNavActive} />

              <SidebarDesktopFooter />

              <SidebarMobileAccount />
            </Sidebar>

            <SidebarInset className="min-h-0 min-w-0 w-0 overflow-hidden flex flex-col">
              <main
                id="main-content"
                tabIndex={-1}
                className={`flex-1 min-h-0 outline-none ${
                  pathname.startsWith("/communication") || (pathname.startsWith("/projects") && !pathname.startsWith("/projects/spaces"))
                    ? "overflow-hidden"
                    : "overflow-y-auto p-4 sm:p-6 lg:p-8"
                }`}
              >
                <PageTransition>{children}</PageTransition>
              </main>
            </SidebarInset>
          </div>
        </SidebarProvider>

        <CommandDialog open={searchOpen} onOpenChange={setSearchOpen}>
          <CommandInput placeholder="Type a command or search..." />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            <CommandGroup heading="Suggestions">
              {navigationItems.map((item) => {
                const ItemIcon = item.icon
                return (
                  <CommandItem
                    key={item.href}
                    value={item.label}
                    onSelect={() => {
                      setSearchOpen(false)
                      router.push(item.href)
                    }}
                  >
                    <ItemIcon className="mr-2 h-4 w-4" />
                    <span>{item.label}</span>
                  </CommandItem>
                )
              })}
            </CommandGroup>
          </CommandList>
        </CommandDialog>

        <OfflineBanner />
      </div>
    </ClientOnly>
  )
}
