"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { DynamicPanelLayout } from "@/features/dashboard/dynamic-dashboard";
import { DashboardDataProvider } from "@/features/dashboard/dashboard-data";
import { defaultPanelsForRoleName, panelInPlan } from "@/lib/orbita/panel-config";
import { usePlanFeatures } from "@/hooks/use-permission";
import { PANEL_REGISTRY, PANEL_MAP } from "@/lib/orbita/panel-registry";
import { dashboardApi, rolesApi, type RoleSummary } from "@/lib/api/dashboard";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  GripVertical, ArrowUp, ArrowDown, Eye, EyeOff, RotateCcw,
  Check, Sparkles, Shield, Save, Loader2,
} from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

const CATEGORY_LABEL: Record<string, string> = {
  header: "Header",
  kpi: "KPI Cards",
  chart: "Charts",
  list: "Lists & Feeds",
  action: "Actions",
};

export function PanelConfigurator() {
  const planFeatures = usePlanFeatures();
  const queryClient = useQueryClient();

  // ── Real roles from the tenant DB ─────────────────────────────────
  const { data: roles, isLoading: rolesLoading } = useQuery({
    queryKey: ["roles"],
    queryFn: async () => (await rolesApi.list()).data ?? [],
    staleTime: 5 * 60_000,
  });

  const [editingRoleId, setEditingRoleId] = React.useState<string | null>(null);
  const role: RoleSummary | undefined =
    roles?.find((r) => r.id === editingRoleId) ?? roles?.[0];

  // ── Saved layout for the selected role ────────────────────────────
  const { data: savedPanels, isLoading: panelsLoading } = useQuery({
    queryKey: ["dashboard", "panels", role?.id],
    enabled: Boolean(role),
    queryFn: async () => (await dashboardApi.getRolePanels(role!.id)).data?.panels ?? [],
  });

  // Local edit buffers, one per role — unsaved changes survive switching
  // between role tabs and are discarded on successful save.
  const [drafts, setDrafts] = React.useState<Record<string, string[]>>({});
  const serverPanels = React.useMemo(() => {
    if (!role) return [];
    const ids = savedPanels && savedPanels.length > 0
      ? savedPanels
      : defaultPanelsForRoleName(role.name, role.permissions);
    return ids.filter((id) => panelInPlan(id, planFeatures));
  }, [role, savedPanels, planFeatures]);

  const draft = role ? drafts[role.id] : undefined;
  const enabledPanels = draft ?? serverPanels;
  const isDirty = draft !== undefined && JSON.stringify(draft) !== JSON.stringify(serverPanels);
  const enabledSet = new Set(enabledPanels);
  const disabledPanels = PANEL_REGISTRY.filter((p) => !enabledSet.has(p.id) && panelInPlan(p.id, planFeatures));

  const saveMutation = useMutation({
    mutationFn: async (panels: string[]) => {
      if (!role) throw new Error("No role selected");
      const payload = panels.map((id) => {
        const def = PANEL_MAP[id];
        return { id, title: def?.title ?? id, category: def?.category ?? "general" };
      });
      const res = await dashboardApi.saveRolePanels(role.id, payload);
      if (!res.success) throw new Error(res.message || "Failed to save");
      return res.data?.panels ?? panels;
    },
    onSuccess: () => {
      toast.success(`Saved dashboard layout for ${role?.name}`);
      queryClient.invalidateQueries({ queryKey: ["dashboard", "panels"] });
      if (role) {
        setDrafts((d) => {
          const { [role.id]: _discarded, ...rest } = d;
          return rest;
        });
      }
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Failed to save layout"),
  });

  const update = (next: string[]) => {
    if (role) setDrafts((d) => ({ ...d, [role.id]: next }));
  };

  const move = (id: string, dir: -1 | 1) => {
    const cur = [...enabledPanels];
    const i = cur.indexOf(id);
    const j = i + dir;
    if (i === -1 || j < 0 || j >= cur.length) return;
    [cur[i], cur[j]] = [cur[j]!, cur[i]!];
    update(cur);
  };

  const disable = (id: string) => {
    const def = PANEL_MAP[id];
    if (def?.locked) {
      toast.error(`"${def.title}" is required and can't be disabled`);
      return;
    }
    update(enabledPanels.filter((p) => p !== id));
    toast.success(`Removed "${def?.title}"`);
  };

  const enable = (id: string) => {
    if (enabledSet.has(id)) return;
    update([...enabledPanels, id]);
    toast.success(`Added "${PANEL_MAP[id]?.title}"`);
  };

  if (rolesLoading) {
    return (
      <Card>
        <CardContent className="flex items-center gap-2 p-8 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading roles…
        </CardContent>
      </Card>
    );
  }

  if (!roles || roles.length === 0 || !role) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-muted-foreground">
          No roles found in this workspace.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Role selector + summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            Dynamic Panel Configuration
          </CardTitle>
          <CardDescription>
            Configure which dashboard panels each role sees. Layouts are saved per role and apply to everyone with that role.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {roles.map((r) => {
              const active = r.id === role.id;
              return (
                <button
                  key={r.id}
                  onClick={() => setEditingRoleId(r.id)}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition-all",
                    active
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-border bg-card hover:border-primary/30",
                  )}
                >
                  <div className={cn("flex h-6 w-6 items-center justify-center rounded bg-gradient-to-br text-white", r.color)}>
                    <Shield className="h-3 w-3" />
                  </div>
                  <div className="min-w-0">
                    <p className={cn("text-[13px] font-medium", active ? "text-primary" : "text-foreground")}>
                      {r.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground">{r.userCount} {r.userCount === 1 ? "member" : "members"}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/40 p-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Shield className="h-4.5 w-4.5" />
              </div>
              <div>
                <p className="text-sm font-semibold">{role.name}</p>
                <p className="text-xs text-muted-foreground">{role.description ?? "Custom role"}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default">{enabledPanels.length} enabled</Badge>
              <Badge variant="secondary">{disabledPanels.length} available</Badge>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => {
                  update(defaultPanelsForRoleName(role.name, role.permissions).filter((id) => panelInPlan(id, planFeatures)));
                  toast.success(`Reset to defaults — press Save to apply`);
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </Button>
              <Button
                size="sm"
                className="gap-1.5"
                disabled={!isDirty || saveMutation.isPending}
                onClick={() => saveMutation.mutate(enabledPanels)}
              >
                {saveMutation.isPending
                  ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  : <Save className="h-3.5 w-3.5" />}
                Save layout
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="enabled">
        <TabsList scrollable>
          <TabsTrigger value="enabled" className="gap-1.5">
            <Check className="h-3.5 w-3.5" /> Enabled ({enabledPanels.length})
          </TabsTrigger>
          <TabsTrigger value="available" className="gap-1.5">
            <EyeOff className="h-3.5 w-3.5" /> Available ({disabledPanels.length})
          </TabsTrigger>
          <TabsTrigger value="preview" className="gap-1.5">
            <Eye className="h-3.5 w-3.5" /> Live Preview
          </TabsTrigger>
        </TabsList>

        {/* Enabled panels — reorderable list */}
        <TabsContent value="enabled">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Enabled Panels — {role.name}</CardTitle>
              <CardDescription>Use the arrows to reorder. Top-to-bottom = dashboard top-to-bottom.</CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              {panelsLoading ? (
                <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading layout…
                </div>
              ) : enabledPanels.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-8 text-center">
                  <p className="text-sm text-muted-foreground">No panels enabled. Add some from the &quot;Available&quot; tab.</p>
                </div>
              ) : (
                <ReorderableList
                  panels={enabledPanels}
                  onMoveUp={(id) => move(id, -1)}
                  onMoveDown={(id) => move(id, 1)}
                  onDisable={disable}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Available (disabled) panels — add to dashboard */}
        <TabsContent value="available">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Available Panels</CardTitle>
              <CardDescription>Click &quot;Add&quot; to include a panel on the {role.name} dashboard.</CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              {disabledPanels.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-8 text-center">
                  <Check className="mx-auto h-8 w-8 text-success" />
                  <p className="mt-2 text-sm font-medium">All panels are enabled</p>
                  <p className="text-xs text-muted-foreground">This role sees every available panel.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {disabledPanels.map((p) => {
                    const Icon = p.icon;
                    return (
                      <div
                        key={p.id}
                        className="flex items-start gap-3 rounded-xl border border-border p-4 transition-colors hover:border-primary/30"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-foreground">
                          <Icon className="h-4.5 w-4.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium text-foreground">{p.title}</p>
                            <Badge variant="outline" size="sm">{CATEGORY_LABEL[p.category]}</Badge>
                          </div>
                          <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{p.description}</p>
                        </div>
                        <Button
                          size="sm"
                          variant="subtle"
                          className="shrink-0 gap-1"
                          onClick={() => enable(p.id)}
                        >
                          Add
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Live preview — renders the actual dashboard panels with real data */}
        <TabsContent value="preview">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <Eye className="h-4 w-4 text-primary" /> Live Preview — {role.name}
              </CardTitle>
              <CardDescription>This is exactly what {role.name} sees on their dashboard.</CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="rounded-xl border border-dashed border-border bg-muted/20 p-4">
                <DashboardDataProvider>
                  <DynamicPanelLayout panels={enabledPanels} />
                </DashboardDataProvider>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Reorderable list (arrow-based, accessible)                          */
/* ------------------------------------------------------------------ */

function ReorderableList({
  panels,
  onMoveUp,
  onMoveDown,
  onDisable,
}: {
  panels: string[];
  onMoveUp: (id: string) => void;
  onMoveDown: (id: string) => void;
  onDisable: (id: string) => void;
}) {
  return (
    <div className="space-y-2">
      {panels.map((id, i) => {
        const def = PANEL_MAP[id];
        if (!def) return null;
        const Icon = def.icon;
        return (
          <div
            key={id}
            className="group flex items-center gap-3 rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/30"
          >
            <div className="flex flex-col">
              <button
                onClick={() => onMoveUp(id)}
                disabled={i === 0}
                className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent"
                aria-label="Move up"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => onMoveDown(id)}
                disabled={i === panels.length - 1}
                className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent"
                aria-label="Move down"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
            </div>

            <GripVertical className="h-4 w-4 text-muted-foreground/40" />

            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Icon className="h-4.5 w-4.5" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium text-foreground">{def.title}</p>
                <Badge variant="outline" size="sm">{CATEGORY_LABEL[def.category]}</Badge>
                {def.locked && <Badge variant="warning" size="sm">Required</Badge>}
              </div>
              <p className="truncate text-[12px] text-muted-foreground">{def.description}</p>
            </div>

            <div className="flex items-center gap-1">
              <Badge variant="secondary" size="sm" className="tabular-nums">#{i + 1}</Badge>
              {!def.locked && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => onDisable(id)}
                  aria-label={`Remove ${def.title}`}
                >
                  <EyeOff className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
