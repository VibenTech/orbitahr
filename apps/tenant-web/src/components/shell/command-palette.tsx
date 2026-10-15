"use client";

import { useDebouncedValue } from "@/hooks/use-debounced-value";
import * as React from "react";
import { useRouter } from "next/navigation";
import { useUiStore } from "@/lib/stores/ui-store";
import { NAV_GROUPS, ALL_NAV_ITEMS, NAV_ITEM_MAP } from "@/config/nav-config";
import { Command as CommandPrimitive } from "cmdk";
import {
  Search,
  Sparkles,
  ArrowRight,
  Star,
  Clock,
  Users,
  CalendarDays,
  Wallet,
  FileText,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { useEmployees } from "@/hooks/use-entities";
import { openEmployeeProfile, type EmployeeProfile } from "@/components/shell/employee-profile-sheet";
import { useAuthStore } from "@/lib/stores/auth-store";
import { isFeatureEnabled } from "@/lib/orbita/feature-gate";

const EMPTY_FEATURES: string[] = [];

const QUICK_AI = [
  "Summarize today's attendance",
  "Who is on leave this week?",
  "Generate payroll report for March",
  "Show employees with pending reviews",
];

export function CommandPalette() {
  const router = useRouter();
  const { commandOpen, setCommandOpen, favorites, recent, toggleFavorite } =
    useUiStore();
  const enabledFeatures = useAuthStore(state => state.user?.features ?? EMPTY_FEATURES);
  const [query, setQuery] = React.useState("");
  const debouncedQuery = useDebouncedValue(query);
  // Real employee directory for the People group — only fetched while the
  // palette is open (replaces the old hardcoded RECENT_PEOPLE mock names).
  const { items: employees } = useEmployees(undefined, { enabled: commandOpen });
  const peopleResults = React.useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) return [];
    return employees
      .filter((e) => `${e.name ?? ""} ${e.email ?? ""}`.toLowerCase().includes(q))
      .slice(0, 6);
  }, [employees, debouncedQuery]);

  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setCommandOpen(!commandOpen);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [commandOpen, setCommandOpen]);

  React.useEffect(() => {
    if (!commandOpen) setQuery("");
  }, [commandOpen]);

  if (!commandOpen) return null;

  const go = (id: string) => {
    const item = NAV_ITEM_MAP[id];
    if (item) {
      router.push(item.href);
    }
    setCommandOpen(false);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center p-4 pt-[12vh]">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-fade-in"
        onClick={() => setCommandOpen(false)}
      />
      <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-popover shadow-premium-lg animate-fade-in">
        <CommandPrimitive
          className="flex flex-col"
          loop
          shouldFilter={false}
        >
          <div className="flex items-center gap-3 border-b border-border px-4">
            <Search className="h-4 w-4 text-muted-foreground" />
            <CommandPrimitive.Input
              value={query}
              onValueChange={setQuery}
              autoFocus
              placeholder="Search modules, people, or ask AI..."
              className="h-14 flex-1 bg-transparent text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
              ESC
            </kbd>
          </div>

          <CommandPrimitive.List className="max-h-[60vh] overflow-y-auto scrollbar-thin p-2">
            <CommandPrimitive.Empty>
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <Search className="h-5 w-5" />
                </div>
                <p className="text-sm text-muted-foreground">
                  No results for "{debouncedQuery}". Try asking Orbita AI instead.
                </p>
                <button
                  onClick={() => {
                    useUiStore.getState().setAiOpen(true);
                    setCommandOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-[13px] font-medium text-primary-foreground"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Ask Orbita AI
                </button>
              </div>
            </CommandPrimitive.Empty>

            {/* AI suggestions */}
            <CommandGroup heading="Ask Orbita AI" icon={Sparkles}>
              {QUICK_AI.filter((q) => q.toLowerCase().includes(debouncedQuery.toLowerCase())).map((q) => (
                <CommandPrimitive.Item
                  key={q}
                  onSelect={() => {
                    useUiStore.getState().setAiOpen(true);
                    setCommandOpen(false);
                  }}
                  className="group flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm aria-selected:bg-primary/10"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                  <span className="flex-1 text-foreground">{q}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-aria-selected:opacity-100" />
                </CommandPrimitive.Item>
              ))}
            </CommandGroup>

            {/* Favorites & recent */}
            {(favorites.length > 0 || recent.length > 0) && !debouncedQuery && (
              <CommandGroup heading="Favorites & Recent" icon={Star}>
                {[...favorites, ...recent.filter((r) => !favorites.includes(r))]
                  .slice(0, 6)
                  .map((id) => {
                    const item = ALL_NAV_ITEMS.find((i) => i.id === id);
                    if (!item) return null;
                    const Icon = item.icon;
                    return (
                      <CommandPrimitive.Item
                        key={id}
                        onSelect={() => go(id)}
                        className="group flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm aria-selected:bg-primary/10"
                      >
                        <Icon className="h-4 w-4 text-muted-foreground" />
                        <span className="flex-1 text-foreground">{item.label}</span>
                        <span className="text-[11px] text-muted-foreground">{item.group}</span>
                      </CommandPrimitive.Item>
                    );
                  })}
              </CommandGroup>
            )}

            {/* Navigation */}
                        <CommandGroup heading="Navigate" icon={ArrowRight}>
                          {NAV_GROUPS.map((group) =>
                            group.items
                              .filter((i) => i.label.toLowerCase().includes(debouncedQuery.toLowerCase()))
                              .filter((item) => !item.feature || isFeatureEnabled(item, enabledFeatures))
                              .map((item) => {
                    const Icon = item.icon;
                    return (
                      <CommandPrimitive.Item
                        key={item.id}
                        onSelect={() => go(item.id)}
                        className="group flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm aria-selected:bg-primary/10"
                      >
                        <Icon className="h-4 w-4 text-muted-foreground group-aria-selected:text-primary" />
                        <span className="flex-1 text-foreground">{item.label}</span>
                        <span className="text-[11px] text-muted-foreground">{item.group}</span>
                        {favorites.includes(item.id) && (
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        )}
                      </CommandPrimitive.Item>
                    );
                  }),
              )}
            </CommandGroup>

            {/* People */}
            {debouncedQuery && peopleResults.length > 0 && (
              <CommandGroup heading="People" icon={Users}>
                {peopleResults.map((p) => (
                  <CommandPrimitive.Item
                    key={p.id}
                    onSelect={() => {
                      openEmployeeProfile(p as unknown as EmployeeProfile);
                      setCommandOpen(false);
                    }}
                    className="group flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm aria-selected:bg-primary/10"
                  >
                    <EmployeeAvatar name={p.name} src={p.avatarUrl ?? undefined} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-foreground">{p.name}</p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {[p.role, p.department].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                  </CommandPrimitive.Item>
                ))}
              </CommandGroup>
            )}
          </CommandPrimitive.List>

          <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-[11px] text-muted-foreground">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <kbd className="rounded border border-border bg-muted px-1 font-mono">↑↓</kbd>
                navigate
              </span>
              <span className="flex items-center gap-1">
                <kbd className="rounded border border-border bg-muted px-1 font-mono">↵</kbd>
                select
              </span>
            </div>
            <span className="flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-primary" />
              OrbitaHR Command
            </span>
          </div>
        </CommandPrimitive>
      </div>
    </div>
  );
}

function CommandGroup({
  heading,
  icon: Icon,
  children,
}: {
  heading: string;
  icon: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <CommandPrimitive.Group
      heading={
        <div className="flex items-center gap-1.5 px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <Icon className="h-3 w-3" />
          {heading}
        </div>
      }
      className="[&_[cmdk-group-heading]]:px-1"
    >
      {children}
    </CommandPrimitive.Group>
  );
}
