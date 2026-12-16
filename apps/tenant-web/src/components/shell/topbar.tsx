"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useUiStore } from "@/lib/stores/ui-store";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Search,
  Sparkles,
  Bell,
  Menu,
  Sun,
  Moon,
  Command as CommandIcon,
  Plus,
  HelpCircle,
  ChevronDown,
  UserCircle,
  Settings,
  LogOut,
  Keyboard,
  CalendarDays,
  Receipt,
  Briefcase,
  Megaphone,
  FolderKanban,
  Award,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { ALL_NAV_ITEMS } from "@/config/nav-config";
import { useCan, usePermissions } from "@/hooks/use-permission";
import { isFeatureEnabled } from "@/lib/orbita/feature-gate";
import { getModuleForNavItem } from "@/lib/orbita/nav-access";
import { openActionById } from "@/lib/orbita/action-registry";
import { InboxMenu } from "@/components/shell/inbox-menu";
import { useUnreadCount } from "@/hooks/use-notifications-data";
import { useUser, useLogout } from "@/lib/stores/auth-store";
import { getRoleDisplayName } from "@/lib/role-utils";
import { useTheme } from "next-themes";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuShortcut,
} from "@/components/ui/dropdown-menu";

/** Each entry is offered only to people who can create in that module. */
const QUICK_CREATE: { actionId: string; module: string; label: string; icon: LucideIcon }[] = [
  { actionId: "create-employee", module: "employee", label: "Add employee", icon: UserCircle },
  { actionId: "create-leave", module: "leave", label: "Request leave", icon: CalendarDays },
  { actionId: "create-expense", module: "expense", label: "Expense claim", icon: Receipt },
  { actionId: "create-payroll-run", module: "payroll", label: "Payroll run", icon: Wallet },
  { actionId: "create-job", module: "job", label: "Job posting", icon: Briefcase },
  { actionId: "create-announcement", module: "announcements", label: "Announcement", icon: Megaphone },
  { actionId: "create-project", module: "projects", label: "New project", icon: FolderKanban },
  { actionId: "create-kudos", module: "recognition", label: "Give kudos", icon: Award },
];
const QUICK_CREATE_CHECKS = QUICK_CREATE.map(({ module }) => ({ module, action: "create" as const }));
const EMPTY_FEATURES: string[] = [];

/** The plan includes the module's page (modules with no feature flag always do). */
function moduleInPlan(module: string, features: string[]): boolean {
  const item = ALL_NAV_ITEMS.find((i) => getModuleForNavItem(i.id) === module);
  return !item?.feature || isFeatureEnabled(item, features);
}

export function Topbar() {
  const router = useRouter();
  const {
    setCommandOpen,
    setAiOpen,
    setMobileSidebarOpen,
    notifOpen,
    setNotifOpen,
    toggleSidebar,
  } = useUiStore();
  const user = useUser();
  const logout = useLogout();
  const features = user?.features ?? EMPTY_FEATURES;
  const createPerms = usePermissions(QUICK_CREATE_CHECKS);
  const createItems = QUICK_CREATE.filter(
    ({ module }) => createPerms[`${module}:create`]?.allowed && moduleInPlan(module, features),
  );
  const canOpenSettings = useCan("settings", "view");
  const { theme, setTheme } = useTheme();
  const { data: unreadCount = 0 } = useUnreadCount();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  const displayName = user ? `${user.firstName} ${user.lastName}`.trim() || user.email : "";
  const roleLabel = user ? user.roleName || getRoleDisplayName(user.role) : "";

  const handleSignOut = async () => {
    await logout();
    window.location.assign("/login");
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b border-border bg-background/80 px-3 backdrop-blur-xl sm:px-5">
      {/* Mobile menu */}
      <Button
        variant="ghost"
        size="icon-sm"
        className="lg:hidden"
        onClick={() => setMobileSidebarOpen(true)}
      >
        <Menu className="h-5 w-5" />
      </Button>

      {/* Desktop collapse */}
      <Button
        variant="ghost"
        size="icon-sm"
        className="hidden lg:flex"
        onClick={toggleSidebar}
      >
        <Menu className="h-5 w-5" />
      </Button>

      {/* Search */}
      <button
        onClick={() => setCommandOpen(true)}
        aria-label="Open search command palette"
        className="group flex h-9 flex-1 max-w-md items-center gap-2.5 rounded-lg border border-border bg-muted/50 px-3 text-sm text-muted-foreground transition-all hover:border-border hover:bg-muted"
      >
        <Search className="h-4 w-4" />
        <span className="flex-1 text-left">
          Search <span className="hidden sm:inline">employees, modules...</span>
        </span>
        <kbd className="hidden items-center gap-0.5 rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground sm:inline-flex">
          <CommandIcon className="h-2.5 w-2.5" />K
        </kbd>
      </button>

      <div className="flex flex-1 items-center justify-end gap-1.5 sm:gap-2">
        {/* Quick add */}
        {createItems.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="gradient" size="sm" className="hidden sm:inline-flex gap-1.5" aria-label="Quick create">
              <Plus className="h-4 w-4" />
              Create
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuLabel className="text-xs text-muted-foreground">
              Quick create
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {createItems.map(({ actionId, label, icon: Icon }) => (
              <DropdownMenuItem key={actionId} className="gap-2" onClick={() => openActionById(actionId)}>
                <Icon className="h-4 w-4" /> {label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        )}

        {/* AI Assistant */}
        <Button
          variant="outline"
          size="icon-sm"
          className="relative"
          onClick={() => setAiOpen(true)}
          title="Ask Orbita AI"
          aria-label="Ask Orbita AI"
        >
          <Sparkles className="h-4 w-4 text-primary" />
        </Button>

        <InboxMenu />

        {/* Notifications */}
        <Button
          variant="outline"
          size="icon-sm"
          className="relative"
          onClick={() => setNotifOpen(!notifOpen)}
          title="Notifications"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-none text-primary-foreground">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Button>

        {/* Theme */}
        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          title="Toggle theme"
          aria-label="Toggle dark/light theme"
        >
          {mounted && theme === "dark" ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </Button>

        {/* Help */}
        <Button
          variant="outline"
          size="icon-sm"
          className="hidden md:inline-flex"
          title="Help"
          aria-label="Contact support"
          asChild
        >
          <a href="mailto:support@orbitahr.app">
            <HelpCircle className="h-4 w-4" />
          </a>
        </Button>

        <div className="mx-1 hidden h-6 w-px bg-border md:block" />

        {/* Profile */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-2 rounded-lg p-1 pr-2 transition-colors hover:bg-muted" aria-label="User account menu">
              <Avatar name={displayName || "User"} src={user?.avatarUrl ?? undefined} size="sm" status="online" />
              <div className="hidden text-left lg:block">
                <p className="text-[13px] font-medium leading-tight text-foreground">
                  {displayName}
                </p>
                <p className="text-[11px] leading-tight text-muted-foreground">
                  {roleLabel}
                </p>
              </div>
              <ChevronDown className="hidden h-3.5 w-3.5 text-muted-foreground lg:block" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <div className="flex items-center gap-3 px-2 py-2">
              <Avatar name={displayName || "User"} src={user?.avatarUrl ?? undefined} size="md" status="online" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{displayName}</p>
                <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                {roleLabel && (
                  <div className="mt-1 flex items-center gap-1">
                    <Badge variant="default" size="sm">{roleLabel}</Badge>
                  </div>
                )}
              </div>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="gap-2" onClick={() => router.push("/profile")}>
              <UserCircle className="h-4 w-4" /> My profile
            </DropdownMenuItem>
            {canOpenSettings && (
              <DropdownMenuItem className="gap-2" onClick={() => router.push("/settings")}>
                <Settings className="h-4 w-4" /> Settings
              </DropdownMenuItem>
            )}
            <DropdownMenuItem className="gap-2" onClick={() => setCommandOpen(true)}>
              <Keyboard className="h-4 w-4" /> Keyboard shortcuts
              <DropdownMenuShortcut>⌘K</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem className="gap-2" asChild>
              <a href="mailto:support@orbitahr.app">
                <HelpCircle className="h-4 w-4" /> Help & support
              </a>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="gap-2 text-destructive focus:text-destructive"
              onClick={handleSignOut}
            >
              <LogOut className="h-4 w-4" /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
