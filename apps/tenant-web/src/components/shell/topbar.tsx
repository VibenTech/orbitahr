"use client";

import * as React from "react";
import { useUiStore } from "@/lib/stores/ui-store";
import { cn } from "@/lib/utils";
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
  Check,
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
  Users,
} from "lucide-react";
import { openActionById } from "@/lib/orbita/action-registry";
import { useRbac } from "@/lib/orbita/rbac-store";
import { usePanelConfig } from "@/lib/orbita/panel-config";
import { toast } from "sonner";
import {
  DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent,
  DropdownMenuPortal,
} from "@/components/ui/dropdown-menu";
import { Shield } from "lucide-react";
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

export function Topbar() {
  const {
    setCommandOpen,
    setAiOpen,
    setMobileSidebarOpen,
    notifOpen,
    setNotifOpen,
    toggleSidebar,
  } = useUiStore();
  const { roles, positions, currentRoleId, currentPositionId, setCurrentRole, setCurrentPosition } = useRbac();
  const currentRole = roles.find((r) => r.id === currentRoleId);
  const currentPosition = positions.find((p) => p.id === currentPositionId);

  // Sync role switch with dashboard panel config
  const setActivePanelRole = usePanelConfig((s) => s.setActiveRole);
  const handleRoleSwitch = (roleId: string) => {
    setCurrentRole(roleId);
    // Also update the dashboard's active role so panels reconfigure
    setActivePanelRole(roleId);
    const role = roles.find((r) => r.id === roleId);
    toast.success(`Switched to ${role?.name ?? "role"}`);
  };

  const handlePositionSwitch = (positionId: string) => {
    setCurrentPosition(positionId);
    const pos = positions.find((p) => p.id === positionId);
    toast.success(`Switched to ${pos?.name ?? "position"}`);
  };
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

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
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="gradient" size="sm" className="hidden sm:inline-flex gap-1.5">
              <Plus className="h-4 w-4" />
              Create
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuLabel className="text-xs text-muted-foreground">
              Quick create
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="gap-2" onClick={() => openActionById("create-employee")}>
              <UserCircle className="h-4 w-4" /> New employee
              <DropdownMenuShortcut>⇧E</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem className="gap-2" onClick={() => openActionById("create-leave")}>
              <CalendarDays className="h-4 w-4" /> Leave request
              <DropdownMenuShortcut>⇧L</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem className="gap-2" onClick={() => openActionById("create-expense")}>
              <Receipt className="h-4 w-4" /> Expense claim
              <DropdownMenuShortcut>⇧X</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem className="gap-2" onClick={() => openActionById("create-job")}>
              <Briefcase className="h-4 w-4" /> Job posting
              <DropdownMenuShortcut>⇧J</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem className="gap-2" onClick={() => openActionById("create-announcement")}>
              <Megaphone className="h-4 w-4" /> Announcement
              <DropdownMenuShortcut>⇧A</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="gap-2" onClick={() => openActionById("create-project")}>
              <FolderKanban className="h-4 w-4" /> New project
            </DropdownMenuItem>
            <DropdownMenuItem className="gap-2" onClick={() => openActionById("create-kudos")}>
              <Award className="h-4 w-4" /> Give kudos
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* AI Assistant */}
        <Button
          variant="outline"
          size="icon-sm"
          className="relative"
          onClick={() => setAiOpen(true)}
          title="Ask Orbita AI"
        >
          <Sparkles className="h-4 w-4 text-primary" />
        </Button>

        {/* Notifications */}
        <Button
          variant="outline"
          size="icon-sm"
          className="relative"
          onClick={() => setNotifOpen(!notifOpen)}
          title="Notifications"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground">
            5
          </span>
        </Button>

        {/* Theme */}
        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          title="Toggle theme"
        >
          {mounted && theme === "dark" ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </Button>

        {/* Help */}
        <Button variant="outline" size="icon-sm" className="hidden md:inline-flex" title="Help">
          <HelpCircle className="h-4 w-4" />
        </Button>

        <div className="mx-1 hidden h-6 w-px bg-border md:block" />

        {/* Profile */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-2 rounded-lg p-1 pr-2 transition-colors hover:bg-muted">
              <Avatar name="Alex Morgan" size="sm" status="online" />
              <div className="hidden text-left lg:block">
                <p className="text-[13px] font-medium leading-tight text-foreground">
                  Alex Morgan
                </p>
                <p className="text-[11px] leading-tight text-muted-foreground">
                  {currentRole?.name ?? "HR Director"}
                </p>
              </div>
              <ChevronDown className="hidden h-3.5 w-3.5 text-muted-foreground lg:block" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <div className="flex items-center gap-3 px-2 py-2">
              <Avatar name="Alex Morgan" size="md" status="online" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">Alex Morgan</p>
                <p className="truncate text-xs text-muted-foreground">alex.morgan@orbitahr.com</p>
                <div className="mt-1 flex items-center gap-1">
                  <Badge variant="default" size="sm">{currentRole?.name}</Badge>
                  <Badge variant="secondary" size="sm">{currentPosition?.name}</Badge>
                </div>
              </div>
            </div>
            <DropdownMenuSeparator />
            {/* Preview as role */}
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className="gap-2">
                <Shield className="h-4 w-4" /> Preview as role
              </DropdownMenuSubTrigger>
              <DropdownMenuPortal>
                <DropdownMenuSubContent className="w-56">
                  <DropdownMenuLabel className="text-xs text-muted-foreground">Switch role</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {roles.map((r) => (
                    <DropdownMenuItem
                      key={r.id}
                      onClick={() => handleRoleSwitch(r.id)}
                      className="gap-2"
                    >
                      <div className={`flex h-5 w-5 items-center justify-center rounded bg-gradient-to-br ${r.color} text-white`}>
                        <Shield className="h-3 w-3" />
                      </div>
                      <span className="flex-1 truncate text-[13px]">{r.name}</span>
                      {r.id === currentRoleId && <Check className="h-3.5 w-3.5 text-primary" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuPortal>
            </DropdownMenuSub>
            {/* Preview as position */}
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className="gap-2">
                <Users className="h-4 w-4" /> Preview as position
              </DropdownMenuSubTrigger>
              <DropdownMenuPortal>
                <DropdownMenuSubContent className="w-56">
                  <DropdownMenuLabel className="text-xs text-muted-foreground">Switch position</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {positions.map((p) => (
                    <DropdownMenuItem
                      key={p.id}
                      onClick={() => handlePositionSwitch(p.id)}
                      className="gap-2"
                    >
                      <Users className="h-4 w-4 text-muted-foreground" />
                      <span className="flex-1 truncate text-[13px]">{p.name}</span>
                      {p.id === currentPositionId && <Check className="h-3.5 w-3.5 text-primary" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuPortal>
            </DropdownMenuSub>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="gap-2">
              <UserCircle className="h-4 w-4" /> My profile
            </DropdownMenuItem>
            <DropdownMenuItem className="gap-2" onClick={() => window.location.href = "/settings"}>
              <Settings className="h-4 w-4" /> Settings
              <DropdownMenuShortcut>⌘,</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem className="gap-2">
              <Keyboard className="h-4 w-4" /> Keyboard shortcuts
              <DropdownMenuShortcut>⌘K</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem className="gap-2">
              <HelpCircle className="h-4 w-4" /> Help & support
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="gap-2 text-destructive focus:text-destructive">
              <LogOut className="h-4 w-4" /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
