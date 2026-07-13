"use client";

import * as React from "react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  OrbitaSheet, OrbitaSheetContent, OrbitaSheetHeader, OrbitaSheetBody,
} from "@/components/ui/orbita-sheet";
import { usePermission, useCan } from "@/hooks/use-permission";
import { ShieldCheck, Lock, RotateCcw } from "lucide-react";
import {
  Boxes, Plus, UserCheck, ClipboardCheck, Monitor, Armchair, Car, Wrench, Package,
  MapPin, CalendarClock, TrendingDown, ChevronRight, Trash2, type LucideIcon,
} from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { cn } from "@/lib/utils";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { openConfirm } from "@/lib/orbita/modal-store";
import { EntityRowActions, RowActions } from "@/components/shared/row-actions";
import { performBulkDelete } from "@/services/crud-dispatcher";
import { toast } from "sonner";
import { useAssets, useEmployees } from "@/hooks/use-entities";
import {
  useAssetStats, useAssetAssignments, useAssetMaintenance,
  useCreateMaintenance, useUpdateMaintenance, useDeleteMaintenance,
  useAssignAsset, useUnassignAsset,
  type AssetAssignment, type AssetMaintenance,
} from "@/hooks/use-assets-data";
import type { Asset, AssetStatus } from "@/types";

/* ----------------------------------------------------------------------------
 * Display helpers
 * -------------------------------------------------------------------------- */

const currency = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const fmtDate = (iso?: string | null) => {
  if (!iso) return "—";
  try { return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }
  catch { return iso; }
};

const CAT_TONE: Record<string, "info" | "warning" | "success" | "secondary"> = {
  it: "info", furniture: "warning", vehicle: "success", equipment: "secondary", other: "secondary",
};

const CAT_ICON: Record<string, LucideIcon> = {
  it: Monitor, furniture: Armchair, vehicle: Car, equipment: Wrench, other: Package,
};

const STATUS_TONE: Record<AssetStatus, "default" | "success" | "warning" | "secondary"> = {
  ASSIGNED: "default",
  AVAILABLE: "success",
  IN_REPAIR: "warning",
  RETIRED: "secondary",
};

const STATUS_LABEL: Record<AssetStatus, string> = {
  ASSIGNED: "Assigned",
  AVAILABLE: "Available",
  IN_REPAIR: "In repair",
  RETIRED: "Retired",
};

const CAT_TONE_CLASS: Record<string, string> = {
  it: "bg-info/10 text-info ring-info/20",
  furniture: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
  vehicle: "bg-success/10 text-success ring-success/20",
  equipment: "bg-secondary text-foreground ring-border",
  other: "bg-secondary text-foreground ring-border",
};

const COND_TONE_PROD: Record<string, "success" | "info" | "warning" | "destructive" | "secondary"> = {
  NEW: "success", EXCELLENT: "info", GOOD: "info", FAIR: "warning", POOR: "destructive",
};

const condUpper = (c?: string) => (c ?? "GOOD").toUpperCase();
const condLabel = (c?: string) => { const u = condUpper(c); return u.charAt(0) + u.slice(1).toLowerCase(); };

const catIcon = (c: string): LucideIcon => CAT_ICON[c] ?? Package;
const catToneClass = (c: string) => CAT_TONE_CLASS[c] ?? CAT_TONE_CLASS.other;

const MAINT_TONE: Record<string, "secondary" | "info" | "success" | "destructive"> = {
  Scheduled: "secondary", "In Progress": "info", Completed: "success", Overdue: "destructive",
};

const tooltipStyle = {
  background: "var(--popover)", border: "1px solid var(--border)",
  borderRadius: 12, fontSize: 13, boxShadow: "var(--shadow-lg)",
};

/* ----------------------------------------------------------------------------
 * Module
 * -------------------------------------------------------------------------- */

export function AssetsModule() {
  const { items: assets, isLoading } = useAssets();
  const { data: stats } = useAssetStats();

  const perm = usePermission("asset", "view");
  const canCreate = useCan("asset", "create");
  const canEdit = useCan("asset", "edit");
  const canDelete = useCan("asset", "delete");

  const [assignSheetOpen, setAssignSheetOpen] = React.useState(false);
  const [assignTargetId, setAssignTargetId] = React.useState<string | null>(null);
  const [maintSheetOpen, setMaintSheetOpen] = React.useState(false);
  const [categoryFilter, setCategoryFilter] = React.useState<string | null>(null);
  const [activeTab, setActiveTab] = React.useState("inventory");

  const inventoryColumns = useInventoryColumns((id) => { setAssignTargetId(id); setAssignSheetOpen(true); }, canEdit);

  const COL_FIELD_MAP: Record<string, string> = {
    assetTag: "name", category: "category", serialNumber: "serial_no", assignedToId: "assigned_date",
    assignedAt: "assigned_date", condition: "condition", status: "condition", location: "location",
    purchasePrice: "purchase_cost", currentValue: "value", purchase: "purchase_cost", actions: "actions",
  };
  const visibleColumns = perm.allowed
    ? inventoryColumns.filter((c) => c.key === "actions" || perm.visibleFields.includes(COL_FIELD_MAP[c.key] ?? c.key))
    : [];

  const assignedCount = stats?.assigned ?? assets.filter((a) => a.status === "ASSIGNED").length;
  const availableCount = stats?.available ?? assets.filter((a) => a.status === "AVAILABLE").length;
  const inRepairCount = stats?.inRepair ?? assets.filter((a) => a.status === "IN_REPAIR").length;

  const assetValue = (a: Asset) => a.currentValue ?? a.value ?? 0;

  const categoryCards = React.useMemo(() => {
    const map = new Map<string, { count: number; value: number }>();
    for (const a of assets) {
      const cat = (a.category ?? "other") as string;
      const prev = map.get(cat) ?? { count: 0, value: 0 };
      map.set(cat, { count: prev.count + 1, value: prev.value + assetValue(a) });
    }
    const toneMap: Record<string, string> = CAT_TONE_CLASS;
    const colorMap: Record<string, string> = {
      it: "oklch(0.55 0.18 255)", furniture: "oklch(0.74 0.16 75)", vehicle: "oklch(0.62 0.15 150)",
      equipment: "oklch(0.6 0.14 280)", other: "oklch(0.7 0.15 200)",
    };
    return Array.from(map.entries()).map(([name, { count, value }], i) => ({
      id: `c${i}`, name, count, value,
      color: colorMap[name] ?? colorMap.other, tone: toneMap[name] ?? toneMap.other,
    }));
  }, [assets]);

  const assetsByCat = React.useMemo(
    () => categoryCards.map((c) => ({ name: c.name, value: c.count, fill: c.color })),
    [categoryCards],
  );

  const assignmentRate = React.useMemo(() => {
    return categoryCards.map((c) => ({
      name: c.name,
      assigned: assets.filter((a) => a.category === c.name && a.status === "ASSIGNED").length,
      available: assets.filter((a) => a.category === c.name && a.status === "AVAILABLE").length,
    }));
  }, [assets, categoryCards]);

  // Depreciation forecast computed from real total purchase cost (5-yr straight line to ~30% salvage)
  const depreciation = React.useMemo(() => {
    const base = stats?.totalPurchaseCost ?? assets.reduce((s, a) => s + (a.purchasePrice ?? a.purchaseCost ?? 0), 0);
    const salvage = base * 0.3;
    return Array.from({ length: 6 }, (_, y) => ({
      year: `Y${y}`,
      value: Math.round(base - ((base - salvage) / 5) * y),
    }));
  }, [assets, stats]);

  const filteredAssets = categoryFilter ? assets.filter((a) => a.category === categoryFilter) : assets;

  return (
    <ModuleScaffold>
      <PageHeader
        title="Assets"
        description="Equipment and inventory tracking"
        icon={<Boxes className="h-5 w-5" />}
        breadcrumbs={[{ label: "Resources" }, { label: "Assets" }]}
        actions={
          <React.Fragment>
            {canEdit && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => { setAssignTargetId(null); setAssignSheetOpen(true); }}>
                <UserCheck className="h-4 w-4" /> Assign
              </Button>
            )}
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("assets")}>
              <ClipboardCheck className="h-4 w-4" /> Export audit
            </Button>
            {canCreate && (
              <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-asset")}>
                <Plus className="h-4 w-4" /> Add asset
              </Button>
            )}
          </React.Fragment>
        }
      />

      {!perm.allowed ? (
        <div className="flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <Lock className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-medium text-foreground">No access to Assets</p>
            <p className="text-[13px] text-muted-foreground">Your current role and position don&apos;t grant view access to this module. Request access from an admin.</p>
          </div>
        </div>
      ) : perm.hiddenFields.length > 0 && (
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 p-3">
          <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
          <p className="text-[13px] text-muted-foreground">
            <span className="font-medium text-foreground">Field-level restrictions active:</span>{" "}
            {perm.hiddenFields.length} field(s) hidden by your role&apos;s permissions.
            <span className="ml-1 text-primary">Scope: {perm.scope}</span>
          </p>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Assets" value={stats?.total ?? assets.length} icon={Boxes} tone="primary" />
        <StatCard label="Assigned" value={assignedCount} icon={UserCheck} tone="success"
          change={assets.length > 0 ? Math.round((assignedCount / Math.max(assets.length, 1)) * 100) : 0}
          changeLabel="utilization" />
        <StatCard label="Available" value={availableCount} icon={Package} tone="info" />
        <StatCard label="In Repair" value={inRepairCount} icon={Wrench} tone="warning" />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="inventory"><Package className="h-3.5 w-3.5" /> Inventory</TabsTrigger>
          <TabsTrigger value="assignments"><UserCheck className="h-3.5 w-3.5" /> Assignments</TabsTrigger>
          <TabsTrigger value="categories"><Boxes className="h-3.5 w-3.5" /> Categories</TabsTrigger>
          <TabsTrigger value="maintenance"><Wrench className="h-3.5 w-3.5" /> Maintenance</TabsTrigger>
          <TabsTrigger value="reports"><TrendingDown className="h-3.5 w-3.5" /> Reports</TabsTrigger>
        </TabsList>

        {/* INVENTORY */}
        <TabsContent value="inventory">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle>Asset Inventory</CardTitle>
                  <CardDescription>All tracked assets across locations</CardDescription>
                </div>
                {categoryFilter && (
                  <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setCategoryFilter(null)}>
                    <RotateCcw className="h-3.5 w-3.5" /> Clear filter: {capitalize(categoryFilter)}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex items-center justify-center py-16">
                  <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
                </div>
              ) : assets.length === 0 ? (
                <EmptyState
                  icon={Boxes}
                  title="No assets yet"
                  description="Add your first asset to start tracking inventory."
                  primaryLabel={canCreate ? "Add asset" : undefined}
                  primaryAction={canCreate ? () => openActionById("create-asset") : undefined}
                />
              ) : (
                <DataTable<Asset>
                  columns={visibleColumns}
                  data={filteredAssets}
                  getRowId={(r) => r.id}
                  searchKeys={["assetTag", "tag", "name", "serialNumber", "serial", "assignedTo", "location"]}
                  searchPlaceholder="Search by tag, name, serial..."
                  pageSize={10}
                  defaultSort={{ key: "assetTag", dir: "asc" }}
                  bulkActions={[
                    { label: "Export", onClick: () => quickExport("assets") },
                    ...(canDelete ? [{
                      label: "Delete",
                      onClick: async (sel: Asset[]) => { await performBulkDelete("assets", sel.map((r) => r.id)); },
                      variant: "destructive" as const,
                    }] : []),
                  ]}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ASSIGNMENTS */}
        <TabsContent value="assignments">
          <AssignmentsTab canEdit={canEdit} />
        </TabsContent>

        {/* CATEGORIES */}
        <TabsContent value="categories">
          {categoryCards.length === 0 ? (
            <EmptyState icon={Boxes} title="No categories yet" description="Add assets to see category breakdowns." />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {categoryCards.map((c) => {
                const Icon = catIcon(c.name);
                return (
                  <Card key={c.id} interactive>
                    <CardContent className="flex flex-col gap-3 p-5">
                      <div className="flex items-center justify-between">
                        <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl ring-1", c.tone)}>
                          <Icon className="h-5 w-5" />
                        </div>
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />
                      </div>
                      <div>
                        <p className="text-[13px] text-muted-foreground">{capitalize(c.name)}</p>
                        <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{c.count}</p>
                        <p className="text-[12px] text-muted-foreground">{currency(c.value)} total value</p>
                      </div>
                      <div className="mt-1 border-t border-border pt-3">
                        <Button variant="ghost" size="sm" className="w-full justify-between text-[13px]"
                          onClick={() => { setCategoryFilter(c.name); setActiveTab("inventory"); }}>
                          View assets <ChevronRight className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* MAINTENANCE */}
        <TabsContent value="maintenance">
          <MaintenanceTab onSchedule={() => setMaintSheetOpen(true)} canEdit={canEdit} />
        </TabsContent>

        {/* REPORTS */}
        <TabsContent value="reports" className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>Assets by Category</CardTitle>
                <CardDescription>Distribution of {assets.length} tracked assets</CardDescription>
              </CardHeader>
              <CardContent>
                {assetsByCat.length === 0 ? (
                  <p className="py-12 text-center text-[13px] text-muted-foreground">No data yet</p>
                ) : (
                  <div className="flex items-center gap-4">
                    <div className="h-[200px] w-[200px] shrink-0 overflow-hidden">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={assetsByCat} dataKey="value" nameKey="name" innerRadius={56} outerRadius={88} paddingAngle={2}>
                            {assetsByCat.map((entry, i) => <Cell key={i} fill={entry.fill} stroke="var(--card)" strokeWidth={2} />)}
                          </Pie>
                          <Tooltip contentStyle={tooltipStyle} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="flex-1 space-y-2">
                      {assetsByCat.map((c) => (
                        <div key={c.name} className="flex items-center justify-between text-[13px]">
                          <span className="flex items-center gap-2">
                            <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.fill }} />
                            <span className="text-muted-foreground">{capitalize(c.name)}</span>
                          </span>
                          <span className="tabular-nums font-medium">{c.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>Value Depreciation</CardTitle>
                <CardDescription>5-year straight-line forecast on {currency(stats?.totalPurchaseCost ?? 0)} purchase cost</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[240px] w-full overflow-hidden">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={depreciation} margin={{ left: -8, right: 8, top: 8, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="year" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                      <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                      <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => currency(v)} />
                      <Line type="monotone" dataKey="value" stroke="oklch(0.74 0.16 75)" strokeWidth={2.5} dot={{ r: 3, fill: "oklch(0.74 0.16 75)" }} activeDot={{ r: 5 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Assignment Rate by Category</CardTitle>
              <CardDescription>Assigned vs available assets per category</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[260px] w-full overflow-hidden">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={assignmentRate} margin={{ left: -16, right: 8, top: 8, bottom: 0 }} barGap={4}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)", opacity: 0.4 }} />
                    <Bar dataKey="assigned" stackId="a" fill="oklch(0.55 0.18 255)" maxBarSize={56} />
                    <Bar dataKey="available" stackId="a" fill="oklch(0.62 0.15 150)" radius={[4, 4, 0, 0]} maxBarSize={56} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 flex items-center justify-center gap-6 text-[12px]">
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: "oklch(0.55 0.18 255)" }} /><span className="text-muted-foreground">Assigned</span></span>
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: "oklch(0.62 0.15 150)" }} /><span className="text-muted-foreground">Available</span></span>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {assignSheetOpen && (
        <AssignAssetSheet
          assets={assets}
          presetAssetId={assignTargetId}
          onClose={() => { setAssignSheetOpen(false); setAssignTargetId(null); }}
        />
      )}
      {maintSheetOpen && (
        <ScheduleMaintenanceSheet assets={assets} onClose={() => setMaintSheetOpen(false)} />
      )}
    </ModuleScaffold>
  );
}

/* ----------------------------------------------------------------------------
 * Inventory columns
 * -------------------------------------------------------------------------- */

function useInventoryColumns(onAssign: (id: string) => void, canEdit: boolean): Column<Asset>[] {
  const { mutate: unassign } = useUnassignAsset();
  return React.useMemo(() => [
    {
      key: "assetTag", header: "Asset Tag", sticky: true,
      sortValue: (r) => r.assetTag ?? r.tag ?? "",
      cell: (r) => {
        const Icon = catIcon(r.category as string);
        return (
          <div className="flex items-center gap-2.5">
            <div className={cn("flex h-8 w-8 items-center justify-center rounded-lg ring-1", catToneClass(r.category as string))}>
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-foreground">{r.name}</p>
              <p className="text-[11px] tabular-nums text-muted-foreground">{r.assetTag ?? r.tag}</p>
            </div>
          </div>
        );
      },
    },
    {
      key: "category", header: "Category", sortValue: (r) => r.category,
      cell: (r) => <Badge variant={CAT_TONE[r.category as string] ?? "secondary"} size="sm">{capitalize(r.category as string)}</Badge>,
    },
    {
      key: "serialNumber", header: "Serial Number", sortValue: (r) => r.serialNumber ?? r.serial ?? "",
      cell: (r) => <code className="text-[12px] tabular-nums text-muted-foreground">{r.serialNumber ?? r.serial ?? "—"}</code>,
    },
    {
      key: "condition", header: "Condition", sortValue: (r) => condUpper(r.condition),
      cell: (r) => <Badge variant={COND_TONE_PROD[condUpper(r.condition)] ?? "secondary"} size="sm">{condLabel(r.condition)}</Badge>,
    },
    {
      key: "assignedToId", header: "Assigned To", sortValue: (r) => r.assignedTo ?? "—",
      cell: (r) =>
        r.assignedTo ? (
          <div className="flex items-center gap-2">
            <Avatar name={r.assignedTo} size="xs" />
            <span className="text-[13px]">{r.assignedTo}</span>
          </div>
        ) : <span className="text-[12px] text-muted-foreground">— Unassigned —</span>,
    },
    {
      key: "assignedAt", header: "Assigned At", sortValue: (r) => r.assignedAt ?? "",
      cell: (r) => r.assignedAt ? <span className="tabular-nums text-[13px] text-muted-foreground">{fmtDate(r.assignedAt)}</span> : <span className="text-[12px] text-muted-foreground">—</span>,
    },
    {
      key: "status", header: "Status", sortValue: (r) => r.status,
      cell: (r) => <Badge variant={STATUS_TONE[r.status]} dot>{STATUS_LABEL[r.status]}</Badge>,
    },
    {
      key: "location", header: "Location", sortValue: (r) => r.location ?? "",
      cell: (r) => <span className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground"><MapPin className="h-3.5 w-3.5" />{r.location ?? "—"}</span>,
    },
    {
      key: "purchasePrice", header: "Purchase Price", align: "right",
      sortValue: (r) => r.purchasePrice ?? r.purchaseCost ?? 0,
      cell: (r) => <span className="tabular-nums text-[13px] text-muted-foreground">{currency(r.purchasePrice ?? r.purchaseCost ?? 0)}</span>,
    },
    {
      key: "currentValue", header: "Current Value", align: "right",
      sortValue: (r) => r.currentValue ?? r.value ?? 0,
      cell: (r) => <span className="tabular-nums font-medium">{currency(r.currentValue ?? r.value ?? 0)}</span>,
    },
    {
      key: "purchase", header: "Purchased", sortValue: (r) => r.purchaseDate ?? "",
      cell: (r) => <span className="tabular-nums text-[13px] text-muted-foreground">{fmtDate(r.purchaseDate)}</span>,
    },
    {
      key: "actions", header: "Actions", align: "right", hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {canEdit && r.status === "ASSIGNED" ? (
            <Button variant="ghost" size="icon-sm" aria-label="Return" title="Return asset"
              onClick={() => openConfirm({
                title: `Return ${r.name}?`,
                description: `${r.assignedTo ?? "The holder"} will be unassigned and the asset marked available.`,
                tone: "primary", confirmLabel: "Return",
                onConfirm: () => unassign({ assetId: r.id }, { onSuccess: () => toast.success("Asset returned") }),
              })}>
              <RotateCcw className="h-4 w-4" />
            </Button>
          ) : canEdit && r.status === "AVAILABLE" ? (
            <Button variant="ghost" size="icon-sm" aria-label="Assign" title="Assign asset" onClick={() => onAssign(r.id)}>
              <UserCheck className="h-4 w-4" />
            </Button>
          ) : null}
          {canEdit && <EntityRowActions entity="assets" module="asset" id={r.id} name={r.name} editActionId="create-asset" />}
        </div>
      ),
    },
  ], [onAssign, unassign, canEdit]);
}

/* ----------------------------------------------------------------------------
 * Assignments tab
 * -------------------------------------------------------------------------- */

function AssignmentsTab({ canEdit }: { canEdit: boolean }) {
  const { data: assignments = [], isLoading } = useAssetAssignments();
  const { mutate: unassign } = useUnassignAsset();

  const columns: Column<AssetAssignment>[] = [
    {
      key: "asset", header: "Asset", sortValue: (r) => r.asset,
      cell: (r) => {
        const Icon = catIcon(r.category);
        return (
          <div className="flex items-center gap-2.5">
            <div className={cn("flex h-8 w-8 items-center justify-center rounded-lg ring-1", catToneClass(r.category))}>
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-foreground">{r.asset}</p>
              <p className="text-[11px] tabular-nums text-muted-foreground">{r.tag}</p>
            </div>
          </div>
        );
      },
    },
    {
      key: "employee", header: "Employee", sortValue: (r) => r.employee ?? "",
      cell: (r) => (
        <div className="flex items-center gap-2">
          <Avatar name={r.employee ?? "?"} src={r.employeeAvatar ?? undefined} size="xs" />
          <div className="min-w-0">
            <p className="truncate text-[13px]">{r.employee ?? "—"}</p>
            {r.department && <p className="text-[11px] text-muted-foreground">{r.department}</p>}
          </div>
        </div>
      ),
    },
    { key: "assignedAt", header: "Assigned", sortValue: (r) => r.assignedAt ?? "", cell: (r) => <span className="tabular-nums text-[13px]">{fmtDate(r.assignedAt)}</span> },
    {
      key: "expectedReturn", header: "Expected Return", sortValue: (r) => r.expectedReturn ?? "—",
      cell: (r) => r.expectedReturn ? <span className="tabular-nums text-[13px] text-muted-foreground">{fmtDate(r.expectedReturn)}</span> : <span className="text-[12px] text-muted-foreground">— Indefinite —</span>,
    },
    { key: "condition", header: "Condition", sortValue: (r) => r.condition, cell: (r) => <Badge variant={COND_TONE_PROD[condUpper(r.condition)] ?? "secondary"} size="sm">{condLabel(r.condition)}</Badge> },
    ...(canEdit ? [{
      key: "actions", header: "Actions", align: "right" as const, hideable: false,
      cell: (r: AssetAssignment) => (
        <Button variant="outline" size="sm" className="gap-1.5"
          onClick={() => openConfirm({
            title: `Request return of ${r.asset}?`,
            description: `${r.employee} will be unassigned and the asset marked available.`,
            tone: "primary", confirmLabel: "Return asset",
            onConfirm: () => unassign({ assetId: r.assetId }, { onSuccess: () => toast.success("Asset returned") }),
          })}>
          <UserCheck className="h-3.5 w-3.5" /> Return
        </Button>
      ),
    }] : []),
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Active Assignments</CardTitle>
        <CardDescription>Assets currently checked out to employees</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-16"><span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" /></div>
        ) : assignments.length === 0 ? (
          <EmptyState icon={UserCheck} title="No active assignments" description="Assign an asset from the inventory tab to see it here." />
        ) : (
          <DataTable<AssetAssignment>
            columns={columns} data={assignments} getRowId={(r) => r.id}
            searchKeys={["asset", "tag", "employee"]} searchPlaceholder="Search assignments..."
            pageSize={8} defaultSort={{ key: "assignedAt", dir: "desc" }}
            bulkActions={[{ label: "Export", onClick: () => quickExport("assignments") }]}
          />
        )}
      </CardContent>
    </Card>
  );
}

/* ----------------------------------------------------------------------------
 * Maintenance tab
 * -------------------------------------------------------------------------- */

function MaintenanceTab({ onSchedule, canEdit }: { onSchedule: () => void; canEdit: boolean }) {
  const { data: records = [], isLoading } = useAssetMaintenance();
  const { mutate: updateMaint } = useUpdateMaintenance();
  const { mutate: deleteMaint } = useDeleteMaintenance();

  const columns: Column<AssetMaintenance>[] = [
    {
      key: "asset", header: "Asset", sortValue: (r) => r.asset ?? "",
      cell: (r) => (
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-warning/15 text-[oklch(0.42_0.08_75)] ring-1 ring-warning/25 dark:text-warning">
            <Wrench className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.asset ?? "—"}</p>
            <p className="text-[11px] tabular-nums text-muted-foreground">{r.tag}</p>
          </div>
        </div>
      ),
    },
    { key: "type", header: "Type", sortValue: (r) => r.type, cell: (r) => <Badge variant="secondary" size="sm">{r.type}</Badge> },
    {
      key: "scheduled", header: "Scheduled", sortValue: (r) => r.scheduled ?? "",
      cell: (r) => <span className="inline-flex items-center gap-1.5 text-[13px]"><CalendarClock className="h-3.5 w-3.5 text-muted-foreground" /><span className="tabular-nums">{fmtDate(r.scheduled)}</span></span>,
    },
    { key: "status", header: "Status", sortValue: (r) => r.status, cell: (r) => <Badge variant={MAINT_TONE[r.status] ?? "secondary"} dot>{r.status}</Badge> },
    { key: "vendor", header: "Vendor", sortValue: (r) => r.vendor ?? "", cell: (r) => <span className="text-[13px] text-muted-foreground">{r.vendor ?? "—"}</span> },
    { key: "cost", header: "Cost", align: "right", sortValue: (r) => r.cost, cell: (r) => <span className="tabular-nums font-medium">{currency(r.cost)}</span> },
    ...(canEdit ? [{
      key: "actions", header: "Actions", align: "right" as const, hideable: false,
      cell: (r: AssetMaintenance) => (
        <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
          <RowActions module="asset" items={[
            ...(r.status !== "Completed" ? [{
              label: "Mark completed", icon: ClipboardCheck, permissionAction: "edit" as const,
              onClick: () => updateMaint({ id: r.id, patch: { status: "Completed" } }, { onSuccess: () => toast.success("Maintenance completed") }),
            }] : []),
            ...(r.status === "Scheduled" ? [{
              label: "Start work", icon: Wrench, permissionAction: "edit" as const,
              onClick: () => updateMaint({ id: r.id, patch: { status: "In Progress" } }, { onSuccess: () => toast.success("Maintenance started") }),
            }] : []),
            {
              label: "Delete", icon: Trash2, tone: "destructive" as const, permissionAction: "delete" as const,
              confirm: {
                title: `Delete maintenance record?`, description: `This will remove the ${r.type.toLowerCase()} record for ${r.asset}.`,
                tone: "destructive" as const,
                onConfirm: () => deleteMaint(r.id, { onSuccess: () => toast.success("Record deleted") }),
              },
            },
          ]} />
        </div>
      ),
    }] : []),
  ];

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <div>
            <CardTitle>Maintenance Schedule</CardTitle>
            <CardDescription>Upcoming and completed maintenance events</CardDescription>
          </div>
          {canEdit && (
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={onSchedule}>
              <Plus className="h-4 w-4" /> Schedule
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-16"><span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" /></div>
        ) : records.length === 0 ? (
          <EmptyState icon={Wrench} title="No maintenance scheduled" description="Schedule maintenance to track repairs and inspections." primaryLabel={canEdit ? "Schedule maintenance" : undefined} primaryAction={canEdit ? onSchedule : undefined} />
        ) : (
          <DataTable<AssetMaintenance>
            columns={columns} data={records} getRowId={(r) => r.id}
            searchKeys={["asset", "tag", "vendor", "type"]} searchPlaceholder="Search maintenance..."
            pageSize={8} defaultSort={{ key: "scheduled", dir: "asc" }}
            bulkActions={[{ label: "Export", onClick: () => quickExport("maintenance") }]}
          />
        )}
      </CardContent>
    </Card>
  );
}

/* ----------------------------------------------------------------------------
 * Assign Asset sheet
 * -------------------------------------------------------------------------- */

function AssignAssetSheet({ assets, presetAssetId, onClose }: { assets: Asset[]; presetAssetId: string | null; onClose: () => void }) {
  const { items: employees } = useEmployees();
  const { mutate: assign, isPending } = useAssignAsset();
  const [assetId, setAssetId] = React.useState<string>(presetAssetId ?? "");
  const [employeeId, setEmployeeId] = React.useState("");
  const [condition, setCondition] = React.useState("GOOD");
  const [expectedReturn, setExpectedReturn] = React.useState("");
  const [notes, setNotes] = React.useState("");

  const assignable = assets.filter((a) => a.status === "AVAILABLE" || a.id === presetAssetId);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetId || !employeeId) { toast.error("Pick an asset and an employee"); return; }
    assign(
      { assetId, employeeId, condition, expectedReturn: expectedReturn || undefined, notes: notes || undefined },
      { onSuccess: () => { toast.success("Asset assigned"); onClose(); }, onError: () => toast.error("Failed to assign") },
    );
  };

  return (
    <OrbitaSheet open onOpenChange={(v) => !v && onClose()}>
      <OrbitaSheetContent size="default" side="right">
        <OrbitaSheetHeader title="Assign Asset" description="Allocate an asset to an employee" icon={<UserCheck className="h-5 w-5" />} />
        <OrbitaSheetBody>
          <form onSubmit={submit} className="space-y-4 p-4">
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-foreground">Asset *</label>
              <select value={assetId} onChange={(e) => setAssetId(e.target.value)} required disabled={!!presetAssetId}
                className="h-9 w-full rounded-lg border border-border bg-card px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring">
                <option value="">Select an available asset…</option>
                {assignable.map((a) => <option key={a.id} value={a.id}>{a.assetTag ?? a.tag} — {a.name}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-foreground">Assign to *</label>
              <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} required
                className="h-9 w-full rounded-lg border border-border bg-card px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring">
                <option value="">Select an employee…</option>
                {(employees as any[]).map((emp) => (
                  <option key={emp.id} value={emp.id}>{`${emp.firstName ?? ""} ${emp.lastName ?? ""}`.trim() || emp.name || emp.email}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-foreground">Handover condition</label>
                <select value={condition} onChange={(e) => setCondition(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-card px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring">
                  {["NEW", "EXCELLENT", "GOOD", "FAIR", "POOR"].map((c) => <option key={c} value={c}>{condLabel(c)}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-foreground">Expected return</label>
                <input type="date" value={expectedReturn} onChange={(e) => setExpectedReturn(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-card px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-foreground">Notes</label>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Any handover notes…"
                className="w-full resize-none rounded-lg border border-border bg-card px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <Button type="submit" className="w-full" disabled={isPending || !assetId || !employeeId}>{isPending ? "Assigning…" : "Assign asset"}</Button>
          </form>
        </OrbitaSheetBody>
      </OrbitaSheetContent>
    </OrbitaSheet>
  );
}

/* ----------------------------------------------------------------------------
 * Schedule Maintenance sheet
 * -------------------------------------------------------------------------- */

function ScheduleMaintenanceSheet({ assets, onClose }: { assets: Asset[]; onClose: () => void }) {
  const { mutate: create, isPending } = useCreateMaintenance();
  const [assetId, setAssetId] = React.useState("");
  const [type, setType] = React.useState("Repair");
  const [status, setStatus] = React.useState("Scheduled");
  const [scheduledDate, setScheduledDate] = React.useState("");
  const [cost, setCost] = React.useState("");
  const [vendor, setVendor] = React.useState("");
  const [notes, setNotes] = React.useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetId) { toast.error("Pick an asset"); return; }
    create(
      { assetId, type, status, scheduledDate: scheduledDate || undefined, cost: cost ? Number(cost) : 0, vendor: vendor || undefined, notes: notes || undefined },
      { onSuccess: () => { toast.success("Maintenance scheduled"); onClose(); }, onError: () => toast.error("Failed to schedule") },
    );
  };

  return (
    <OrbitaSheet open onOpenChange={(v) => !v && onClose()}>
      <OrbitaSheetContent size="default" side="right">
        <OrbitaSheetHeader title="Schedule Maintenance" description="Log a repair, inspection or upgrade" icon={<Wrench className="h-5 w-5" />} />
        <OrbitaSheetBody>
          <form onSubmit={submit} className="space-y-4 p-4">
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-foreground">Asset *</label>
              <select value={assetId} onChange={(e) => setAssetId(e.target.value)} required
                className="h-9 w-full rounded-lg border border-border bg-card px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring">
                <option value="">Select an asset…</option>
                {assets.map((a) => <option key={a.id} value={a.id}>{a.assetTag ?? a.tag} — {a.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-foreground">Type</label>
                <select value={type} onChange={(e) => setType(e.target.value)} className="h-9 w-full rounded-lg border border-border bg-card px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring">
                  {["Preventive", "Repair", "Inspection", "Upgrade"].map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-foreground">Status</label>
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 w-full rounded-lg border border-border bg-card px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring">
                  {["Scheduled", "In Progress", "Completed", "Overdue"].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-foreground">Scheduled date</label>
                <input type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} className="h-9 w-full rounded-lg border border-border bg-card px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-foreground">Cost (USD)</label>
                <input type="number" min={0} value={cost} onChange={(e) => setCost(e.target.value)} placeholder="0" className="h-9 w-full rounded-lg border border-border bg-card px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-foreground">Vendor</label>
              <input value={vendor} onChange={(e) => setVendor(e.target.value)} placeholder="e.g. Apple Authorized" className="h-9 w-full rounded-lg border border-border bg-card px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-foreground">Notes</label>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="w-full resize-none rounded-lg border border-border bg-card px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <Button type="submit" className="w-full" disabled={isPending || !assetId}>{isPending ? "Scheduling…" : "Schedule maintenance"}</Button>
          </form>
        </OrbitaSheetBody>
      </OrbitaSheetContent>
    </OrbitaSheet>
  );
}
