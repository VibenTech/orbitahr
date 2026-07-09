"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { DynamicPanelLayout } from "@/features/dashboard/dynamic-dashboard";
import { usePanelConfig, ROLES, ROLE_MAP } from "@/lib/orbita/panel-config";
import { PANEL_REGISTRY, PANEL_MAP } from "@/lib/orbita/panel-registry";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  GripVertical, ArrowUp, ArrowDown, Eye, EyeOff, RotateCcw,
  Check, Sparkles, UserCircle, Crown, Users, User, Wallet, Briefcase,
  type LucideIcon,
} from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

const ROLE_ICONS: Record<string, LucideIcon> = {
  "hr-director": UserCircle,
  manager: Users,
  employee: User,
  finance: Wallet,
  executive: Crown,
  recruiter: Briefcase,
};

const CATEGORY_LABEL: Record<string, string> = {
  header: "Header",
  kpi: "KPI Cards",
  chart: "Charts",
  list: "Lists & Feeds",
  ai: "AI",
  action: "Actions",
};

export function PanelConfigurator() {
  const editingRole = usePanelConfig((s) => s.editingRole);
  const setEditingRole = usePanelConfig((s) => s.setEditingRole);
  const configs = usePanelConfig((s) => s.configs);
  const togglePanel = usePanelConfig((s) => s.togglePanel);
  const moveUp = usePanelConfig((s) => s.moveUp);
  const moveDown = usePanelConfig((s) => s.moveDown);
  const resetRole = usePanelConfig((s) => s.resetRole);
  const enablePanel = usePanelConfig((s) => s.enablePanel);
  const disablePanel = usePanelConfig((s) => s.disablePanel);

  const enabledPanels = configs[editingRole]?.panels ?? ROLE_MAP[editingRole]?.defaultPanels ?? [];
  const enabledSet = new Set(enabledPanels);
  const disabledPanels = PANEL_REGISTRY.filter((p) => !enabledSet.has(p.id));

  const role = ROLE_MAP[editingRole];
  const RIcon = ROLE_ICONS[editingRole] ?? UserCircle;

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
            Configure which panels appear on the dashboard for each role. Changes apply instantly — no code deploy needed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {ROLES.map((r) => {
              const Icon = ROLE_ICONS[r.id] ?? UserCircle;
              const active = r.id === editingRole;
              const count = (configs[r.id]?.panels ?? r.defaultPanels).length;
              return (
                <button
                  key={r.id}
                  onClick={() => setEditingRole(r.id)}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition-all",
                    active
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-border bg-card hover:border-primary/30",
                  )}
                >
                  <Icon className={cn("h-4 w-4", active ? "text-primary" : "text-muted-foreground")} />
                  <div className="min-w-0">
                    <p className={cn("text-[13px] font-medium", active ? "text-primary" : "text-foreground")}>
                      {r.label}
                    </p>
                    <p className="text-[11px] text-muted-foreground">{count} panels</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/40 p-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <RIcon className="h-4.5 w-4.5" />
              </div>
              <div>
                <p className="text-sm font-semibold">{role?.label}</p>
                <p className="text-xs text-muted-foreground">{role?.description}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="default">{enabledPanels.length} enabled</Badge>
              <Badge variant="secondary">{disabledPanels.length} available</Badge>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => {
                  resetRole(editingRole);
                  toast.success(`Reset ${role?.label} to defaults`);
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="enabled">
        <TabsList>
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
              <CardTitle className="text-sm">Enabled Panels — {role?.label}</CardTitle>
              <CardDescription>Drag to reorder, or use the arrows. Top-to-bottom = dashboard top-to-bottom.</CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              {enabledPanels.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-8 text-center">
                  <p className="text-sm text-muted-foreground">No panels enabled. Add some from the "Available" tab.</p>
                </div>
              ) : (
                <ReorderableList
                  roleId={editingRole}
                  panels={enabledPanels}
                  onMoveUp={(id) => { moveUp(editingRole, id); }}
                  onMoveDown={(id) => { moveDown(editingRole, id); }}
                  onDisable={(id) => {
                    const def = PANEL_MAP[id];
                    if (def?.locked) {
                      toast.error(`"${def.title}" is required and can't be disabled`);
                      return;
                    }
                    disablePanel(editingRole, id);
                    toast.success(`Removed "${def?.title}"`);
                  }}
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
              <CardDescription>Click "Add" to include a panel on the {role?.label} dashboard.</CardDescription>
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
                          onClick={() => {
                            enablePanel(editingRole, p.id);
                            toast.success(`Added "${p.title}" to ${role?.label}`);
                          }}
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

        {/* Live preview — renders the actual dashboard panels */}
        <TabsContent value="preview">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <Eye className="h-4 w-4 text-primary" /> Live Preview — {role?.label}
              </CardTitle>
              <CardDescription>This is exactly what {role?.label} sees on their dashboard.</CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="rounded-xl border border-dashed border-border bg-muted/20 p-4">
                <DynamicPanelLayout panels={enabledPanels} />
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
  roleId,
  panels,
  onMoveUp,
  onMoveDown,
  onDisable,
}: {
  roleId: string;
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
