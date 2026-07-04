"use client"

import type React from "react"
import type { LucideIcon } from "lucide-react"

import { useState, useEffect, useLayoutEffect, useMemo } from "react"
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

  const renderCollapsedGroup = (group: NavGroup) => {
    const CategoryIcon = group.icon
    const groupActive = group.items.some((i) => isNavActive(i.href))

    const collapsedIconStyle = {
      background: group.colorMix,
      color: group.color,
    } as const

    if (group.items.length === 1) {
      const sole = group.items[0]
      const translatedLabel = t(sidebarItemI18nKey(sole.name), sole.label)
      return (
        <SidebarMenuItem key={group.categoryId}>
          <SidebarMenuButton
            asChild
            isActive={isNavActive(sole.href)}
            tooltip={translatedLabel}
            className="justify-center [&>svg]:size-4"
            style={collapsedIconStyle}
          >
            <Link href={sole.href} onClick={closeMobile} aria-label={translatedLabel}>
              <CategoryIcon />
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      )
    }

    const translatedGroupLabel = t(sidebarCategoryI18nKey(group.categoryId), group.label)

    return (
      <SidebarMenuItem key={group.categoryId}>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              tooltip={translatedGroupLabel}
              isActive={groupActive}
              className="justify-center [&>svg]:size-4"
              style={collapsedIconStyle}
              aria-label={translatedGroupLabel}
            >
              <CategoryIcon />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="right" align="start" className="min-w-48">
            <DropdownMenuLabel>{translatedGroupLabel}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {group.items.map((item) => {
              const ItemIcon = item.icon
              const translatedItemLabel = t(sidebarItemI18nKey(item.name), item.label)
              return (
                <DropdownMenuItem key={item.href} asChild>
                  <Link
                    href={item.href}
                    onClick={closeMobile}
                    className="flex items-center gap-3"
                  >
                    <ItemIcon className="h-4 w-4 shrink-0" />
                    <span>{translatedItemLabel}</span>
                  </Link>
                </DropdownMenuItem>
              )
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    )
  }

  if (!isMobile && state === "collapsed") {
    return (
      <SidebarContent className="gap-3 overflow-x-hidden py-3 group-data-[collapsible=icon]:items-center">
        <SidebarMenu className="gap-2 group-data-[collapsible=icon]:px-0">
          {grouped.map((group) => renderCollapsedGroup(group))}
        </SidebarMenu>
      </SidebarContent>
    )
  }

  return (
    <SidebarContent className="gap-0 overflow-x-hidden py-2">
      {grouped.map((group, index) => {
        const CategoryIcon = group.icon
        const translatedGroupLabel = t(sidebarCategoryI18nKey(group.categoryId), group.label)

        if (group.items.length === 1) {
          const sole = group.items[0]
          const translatedSoleLabel = t(sidebarItemI18nKey(sole.name), sole.label)
          return (
            <div key={group.categoryId}>
              {index > 0 && (
                <div className="mx-3 my-1.5 h-px bg-sidebar-border/50 group-data-[collapsible=icon]:hidden" />
              )}
              <SidebarMenu className="min-w-0 px-2">
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={isNavActive(sole.href)}
                    tooltip={translatedSoleLabel}
                  >
                    <Link
                      href={sole.href}
                      onClick={closeMobile}
                      className="flex min-w-0 w-full items-center gap-3"
                    >
                      <CategoryIconBadge
                        icon={CategoryIcon}
                        color={group.color}
                        colorMix={group.colorMix}
                      />
                      <span className="min-w-0 flex-1 truncate">{translatedSoleLabel}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </div>
          )
        }

        return (
          <div key={group.categoryId}>
            {index > 0 && (
              <div className="mx-3 my-1.5 h-px bg-sidebar-border/50 group-data-[collapsible=icon]:hidden" />
            )}
            <SidebarMenu className="min-w-0 px-2">
              <Collapsible
                asChild
                className="group/collapsible"
                defaultOpen={group.items.some((i) => isNavActive(i.href))}
              >
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton className="min-w-0 gap-3 text-sidebar-foreground/90 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0">
                      <CategoryIconBadge
                        icon={CategoryIcon}
                        color={group.color}
                        colorMix={group.colorMix}
                      />
                      <span className="min-w-0 flex-1 truncate text-left font-medium group-data-[collapsible=icon]:hidden">
                        {translatedGroupLabel}
                      </span>
                      <ChevronRight className="ml-auto size-4 shrink-0 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90 group-data-[collapsible=icon]:hidden" />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="pt-1 group-data-[collapsible=icon]:hidden">
                    <SidebarMenuSub className="mx-0 gap-1.5 border-none px-0 py-1">
                      {group.items.map((item) => {
                        const ItemIcon = item.icon
                        const translatedItemLabel = t(sidebarItemI18nKey(item.name), item.label)
                        return (
                          <SidebarMenuSubItem key={item.href}>
                            <SidebarMenuSubButton
                              asChild
                              isActive={isNavActive(item.href)}
                              className="h-8 max-w-full gap-2"
                            >
                              <Link
                                href={item.href}
                                onClick={closeMobile}
                                className="flex min-w-0 w-full items-center gap-2"
                              >
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg">
                                  <ItemIcon className="h-4 w-4" />
                                </span>
                                <span className="min-w-0 flex-1 truncate">{translatedItemLabel}</span>
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        )
                      })}
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>
            </SidebarMenu>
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
          <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 flex-shrink-0">
            <div className="flex h-16 items-center justify-between px-4 lg:px-6">
              <div className="flex items-center gap-2">
                <DashboardHeaderSidebarToggle className="shrink-0" />

                <Link
                  href="/dashboard"
                  aria-label="OrbitaHR — dashboard home"
                  className="flex min-w-0 max-w-[min(100%,18rem)] sm:max-w-md items-center gap-2 sm:gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  {tenantSettings?.logoUrl ? (
                    <img
                      src={tenantSettings.logoUrl}
                      alt="Logo"
                      className="h-6 w-auto max-w-[2.5rem] shrink-0 object-contain"
                    />
                  ) : (
                    <img src="/logo.png" alt="Logo" className="h-6 w-auto shrink-0" />
                  )}
                  <div className="flex min-w-0 flex-col gap-0 leading-tight sm:flex-row sm:items-baseline sm:gap-2">
                    <span className="shrink-0 text-sm font-semibold tracking-tight text-foreground sm:text-base">
                      OrbitaHR
                    </span>
                    {brandReady && tenantLabel !== "OrbitaHR" ? (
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
  
              <div className="flex items-center gap-3">
                <LanguageSwitcher />
                <ModeToggle />
                <NotificationsPopover />
  
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      className="group hidden lg:flex h-auto items-center gap-3 rounded-lg p-2 transition-colors hover:bg-muted data-[state=open]:bg-muted"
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
                        <AvatarImage
                          src={user?.avatarUrl || user?.avatar || "/placeholder.svg"}
                          alt={user ? `${user.firstName} ${user.lastName} avatar` : "User avatar"}
                        />
                        <AvatarFallback>
                          {user?.firstName?.[0]}
                          {user?.lastName?.[0]}
                        </AvatarFallback>
                      </Avatar>
                    </Button>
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
              <SidebarHeader
                className="mb-1 border-b border-sidebar-border px-2 py-4 group-data-[collapsible=icon]:p-2"
                title={tenantLabel}
              >
                <div className="flex items-center gap-2 min-w-0 px-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
                  {tenantSettings?.logoUrl ? (
                    <img
                      src={tenantSettings.logoUrl}
                      alt="Company Logo"
                      className="h-9 w-9 shrink-0 rounded-lg object-contain bg-sidebar-accent"
                    />
                  ) : (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sidebar-accent text-sidebar-accent-foreground text-sm font-bold leading-none">
                      {tenantLabel.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <p className="text-sm font-semibold text-sidebar-foreground truncate group-data-[collapsible=icon]:hidden">
                    {tenantLabel}
                  </p>
                </div>
              </SidebarHeader>

              <DashboardSidebarNav grouped={groupedNav} isNavActive={isNavActive} />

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

        <OfflineBanner />
      </div>
    </ClientOnly>
  )
}
