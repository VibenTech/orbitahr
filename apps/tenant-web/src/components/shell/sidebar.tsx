"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useUiStore } from "@/lib/stores/ui-store";
import { NAV_GROUPS, ALL_NAV_ITEMS, NAV_ITEM_MAP } from "@/config/nav-config";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  ChevronLeft,
  ChevronRight,
  Star,
  Clock,
  Sparkles,
  PanelLeftClose,
  PanelLeft,
  Command,
  X,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTheme } from "next-themes";

const ORG_SPACES = [
  { id: "orbita", name: "Orbita HQ", plan: "Enterprise", color: "from-blue-500 to-indigo-600" },
  { id: "orbita-eu", name: "Orbita Europe", plan: "Business", color: "from-emerald-500 to-teal-600" },
  { id: "orbita-apac", name: "Orbita APAC", plan: "Business", color: "from-amber-500 to-orange-600" },
];

export function Sidebar() {
  const pathname = usePathname();
  const {
    sidebarCollapsed,
    toggleSidebar,
    favorites,
    toggleFavorite,
    recent,
    mobileSidebarOpen,
    setMobileSidebarOpen,
    setAiOpen,
  } = useUiStore();

  // Active state: check if pathname starts with the item's href
  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  const favoriteItems = favorites
    .map((id) => NAV_ITEM_MAP[id])
    .filter(Boolean);
  const recentItems = recent
    .map((id) => NAV_ITEM_MAP[id])
    .filter(Boolean)
    .filter((i) => !favorites.includes(i.id));

  const content = (
    <div className="flex h-full flex-col">
      {/* Workspace switcher */}
      <div className="flex h-16 shrink-0 items-center gap-2 border-b border-sidebar-border px-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className={cn(
                "flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors hover:bg-sidebar-accent",
                sidebarCollapsed && "justify-center",
              )}
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-sm">
                <span className="text-sm font-bold">O</span>
              </div>
              {!sidebarCollapsed && (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-sidebar-foreground">
                    Orbita HQ
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">Enterprise · 248 seats</p>
                </div>
              )}
              {!sidebarCollapsed && (
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <DropdownMenuLabel className="text-xs text-muted-foreground">
              Workspaces
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {ORG_SPACES.map((s) => (
              <DropdownMenuItem key={s.id} className="gap-2.5 py-2">
                <div
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br text-white text-xs font-bold",
                    s.color,
                  )}
                >
                  {s.name[0]}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{s.name}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{s.plan}</p>
                </div>
                {s.id === "orbita" && <span className="h-2 w-2 rounded-full bg-primary" />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem className="gap-2 text-primary">
              <Plus className="h-4 w-4" />
              Create workspace
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Quick AI button */}
      <div className="px-3 pt-3">
        <button
          onClick={() => setAiOpen(true)}
          className={cn(
            "group flex w-full items-center gap-2.5 rounded-xl border border-primary/20 bg-gradient-to-br from-primary/10 to-primary/5 p-2.5 text-left transition-all hover:border-primary/30 hover:shadow-glow",
            sidebarCollapsed && "justify-center",
          )}
        >
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Sparkles className="h-4 w-4" />
          </div>
          {!sidebarCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-foreground">Ask Orbita AI</p>
              <p className="truncate text-[11px] text-muted-foreground">Policy search, reports...</p>
            </div>
          )}
        </button>
      </div>

      {/* Nav */}
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin px-3 py-3">
        <nav className="flex flex-col gap-4 pb-4">
          {favoriteItems.length > 0 && !sidebarCollapsed && (
            <SidebarSection label="Favorites" icon={Star}>
              {favoriteItems.map((item) => (
                <SidebarLink
                  key={item.id}
                  item={item}
                  active={isActive(item.href)}
                  collapsed={sidebarCollapsed}
                  isFavorite
                  onNavigate={() => setMobileSidebarOpen(false)}
                  onToggleFav={() => toggleFavorite(item.id)}
                />
              ))}
            </SidebarSection>
          )}

          {recentItems.length > 0 && !sidebarCollapsed && (
            <SidebarSection label="Recent" icon={Clock}>
              {recentItems.map((item) => (
                <SidebarLink
                  key={item.id}
                  item={item}
                  active={isActive(item.href)}
                  collapsed={sidebarCollapsed}
                  onNavigate={() => setMobileSidebarOpen(false)}
                  onToggleFav={() => toggleFavorite(item.id)}
                />
              ))}
            </SidebarSection>
          )}

          {NAV_GROUPS.map((group) => (
            <SidebarSection key={group.label} label={group.label} collapsed={sidebarCollapsed}>
              {group.items.map((item) => (
                <SidebarLink
                  key={item.id}
                  item={item}
                  active={isActive(item.href)}
                  collapsed={sidebarCollapsed}
                  isFavorite={favorites.includes(item.id)}
                  onNavigate={() => setMobileSidebarOpen(false)}
                  onToggleFav={() => toggleFavorite(item.id)}
                />
              ))}
            </SidebarSection>
          ))}
        </nav>
      </div>

      {/* Footer */}
      <div className="shrink-0 border-t border-sidebar-border p-3">
        <button
          onClick={toggleSidebar}
          className={cn(
            "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground",
            sidebarCollapsed && "justify-center",
          )}
        >
          {sidebarCollapsed ? (
            <PanelLeft className="h-4 w-4" />
          ) : (
            <>
              <PanelLeftClose className="h-4 w-4" />
              Collapse
            </>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop */}
      <aside
        className={cn(
          "hidden lg:flex shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-200 ease-out",
          sidebarCollapsed ? "w-[68px]" : "w-[260px]",
        )}
      >
        {content}
      </aside>

      {/* Mobile */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-fade-in"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside className="absolute left-0 top-0 h-full w-[280px] bg-sidebar shadow-premium-lg animate-slide-in">
            <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-4">
              <span className="text-sm font-semibold">Navigation</span>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setMobileSidebarOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="h-[calc(100%-4rem)]">{content}</div>
          </aside>
        </div>
      )}
    </>
  );
}

function SidebarSection({
  label,
  icon: Icon,
  children,
  collapsed,
}: {
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  collapsed?: boolean;
}) {
  if (collapsed) {
    return <div className="flex flex-col gap-1">{children}</div>;
  }
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center gap-1.5 px-2.5 pb-1.5 pt-1">
        {Icon && <Icon className="h-3 w-3 text-muted-foreground/70" />}
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
          {label}
        </span>
      </div>
      {children}
    </div>
  );
}

function SidebarLink({
  item,
  active,
  collapsed,
  isFavorite,
  onNavigate,
  onToggleFav,
}: {
  item: (typeof ALL_NAV_ITEMS)[number];
  active: boolean;
  collapsed: boolean;
  isFavorite?: boolean;
  onNavigate: () => void;
  onToggleFav: () => void;
}) {
  const Icon = item.icon;
  return (
    <div className="group/link relative flex items-center">
      <Link
        href={item.href}
        onClick={onNavigate}
        title={collapsed ? item.label : undefined}
        className={cn(
          "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-all",
          collapsed && "justify-center",
          active
            ? "bg-sidebar-accent text-sidebar-accent-foreground"
            : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
        )}
      >
        <Icon
          className={cn(
            "h-[18px] w-[18px] shrink-0",
            active ? "text-primary" : "text-muted-foreground",
          )}
        />
        {!collapsed && <span className="flex-1 truncate text-left">{item.label}</span>}
        {!collapsed && item.badge && (
          <Badge variant={item.badgeTone === "destructive" ? "destructive" : item.badgeTone === "success" ? "success" : item.badgeTone === "warning" ? "warning" : "info"} size="sm">
            {item.badge}
          </Badge>
        )}
        {collapsed && item.badge && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
            {item.badge}
          </span>
        )}
      </Link>
      {!collapsed && (
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleFav();
          }}
          className={cn(
            "absolute right-1.5 flex h-6 w-6 items-center justify-center rounded-md opacity-0 transition-opacity group-hover/link:opacity-100",
            isFavorite && "opacity-100",
          )}
          title={isFavorite ? "Remove from favorites" : "Add to favorites"}
        >
          <Star
            className={cn(
              "h-3.5 w-3.5",
              isFavorite ? "fill-amber-400 text-amber-400" : "text-muted-foreground hover:text-foreground",
            )}
          />
        </button>
      )}
    </div>
  );
}
