"use client";

import { hasLeft } from "@/lib/employee-status";
import { useBaseCurrency } from "@/hooks/use-base-currency";
import { useMoney } from "@/hooks/use-money";
import { formatCurrencyCompact } from "@/lib/format-currency";
import * as React from "react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Avatar } from "@/components/ui/avatar";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  OrbitaSheet, OrbitaSheetContent, OrbitaSheetHeader, OrbitaSheetBody,
} from "@/components/ui/orbita-sheet";
import { usePermission, useCan } from "@/hooks/use-permission";
import { ShieldCheck, Lock, RotateCcw, AlertTriangle, RefreshCw, Eye, History, FileText } from "lucide-react";
import {
  Boxes, Plus, UserCheck, ClipboardCheck, Monitor, Armchair, Car, Wrench, Package,
  MapPin, CalendarClock, TrendingDown, ChevronRight, Trash2, Archive, ArchiveRestore, type LucideIcon,
} from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { openActionById } from "@/lib/orbita/action-registry";
import { openConfirm } from "@/lib/orbita/modal-store";
import { EntityRowActions, RowActions, type RowMenuItem } from "@/components/shared/row-actions";
import { performBulkDelete, performStatusChange } from "@/services/crud-dispatcher";
import { toast } from "sonner";
import { toastError } from "@/lib/toast-error";
import { useAssets, useEmployees } from "@/hooks/use-entities";
import {
  useAssetStats, useAssetAssignments, useAssetMaintenance, useAssetHistory,
  useCreateMaintenance, useUpdateMaintenance, useDeleteMaintenance,
  useAssignAsset, useUnassignAsset,
  type AssetAssignment, type AssetMaintenance, type AssetHistoryItem,
} from "@/hooks/use-assets-data";
import type { Asset, AssetStatus } from "@/types";

/* ----------------------------------------------------------------------------
 * Display helpers & CSV Exporters
 * -------------------------------------------------------------------------- */

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const CAT_NAMES: Record<string, string> = {
  it: "IT Equipment", furniture: "Furniture", vehicle: "Vehicle", equipment: "Equipment", other: "Other",
};

const catLabel = (c?: string) => {
  if (!c) return "Other";
  const norm = c.toLowerCase();
  return CAT_NAMES[norm] ?? capitalize(c);
};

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

const catIcon = (c: string): LucideIcon => CAT_ICON[c.toLowerCase()] ?? Package;
const catToneClass = (c: string) => CAT_TONE_CLASS[c.toLowerCase()] ?? CAT_TONE_CLASS.other;

const MAINT_TONE: Record<string, "secondary" | "info" | "success" | "destructive"> = {
  Scheduled: "secondary", "In Progress": "info", Completed: "success", Overdue: "destructive",
};

const tooltipStyle = {
  background: "var(--popover)", border: "1px solid var(--border)",
  borderRadius: 12, fontSize: 13, boxShadow: "var(--shadow-lg)",
};

/* Real Client-side CSV Download Primitives */

function downloadCsv(filename: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const escapeCell = (cell: unknown) => {
    if (cell === null || cell === undefined) return '""';
    const str = String(cell);
    if (str.includes('"') || str.includes(',') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return `"${str}"`;
  };
  const content = [headers.map(escapeCell).join(","), ...rows.map((row) => row.map(escapeCell).join(","))].join("\n");
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `${filename}_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  toast.success(`Exported ${filename}.csv — check your downloads`);
}

function exportAssetsCsv(assets: Asset[]) {
  const headers = ["Tag", "Name", "Category", "Serial Number", "Status", "Condition", "Assigned To", "Assigned At", "Expected Return", "Location", "Purchase Cost", "Current Value", "Purchase Date", "Vendor", "Notes"];
  const rows = assets.map((a) => [
    a.assetTag ?? a.tag,
    a.name,
    catLabel(a.category as string),
    a.serialNumber ?? a.serial,
    a.status,
    a.condition,
    a.assignedTo ?? "Unassigned",
    fmtDate(a.assignedAt),
    fmtDate(a.expectedReturnDate),
    a.location,
    a.purchasePrice ?? a.purchaseCost ?? 0,
    a.currentValue ?? a.value ?? 0,
    fmtDate(a.purchaseDate),
    a.vendor,
    a.notes,
  ]);
  downloadCsv("assets_inventory", headers, rows);
}

function exportAssignmentsCsv(assignments: AssetAssignment[]) {
  const headers = ["Asset Tag", "Asset Name", "Category", "Assigned To", "Department", "Assigned At", "Expected Return", "Condition"];
  const rows = assignments.map((a) => [
    a.tag,
    a.asset,
    catLabel(a.category),
    a.employee ?? "—",
    a.department ?? "—",
    fmtDate(a.assignedAt),
    fmtDate(a.expectedReturn),
    a.condition,
  ]);
  downloadCsv("asset_assignments", headers, rows);
}

function exportMaintenanceCsv(records: AssetMaintenance[]) {
  const headers = ["Asset Tag", "Asset Name", "Maintenance Type", "Status", "Scheduled Date", "Completed Date", "Vendor", "Cost", "Notes"];
  const rows = records.map((r) => [
    r.tag ?? "—",
    r.asset ?? "—",
    r.type,
    r.status,
    fmtDate(r.scheduledDate ?? r.scheduled),
    fmtDate(r.completedDate),
    r.vendor ?? "—",
    r.cost,
    r.notes ?? "—",
  ]);
  downloadCsv("asset_maintenance", headers, rows);
}

function exportAuditCsv(assets: Asset[], maintenance: AssetMaintenance[]) {
  const headers = ["Record Type", "Tag / ID", "Asset Name", "Category / Type", "Status", "Holder / Vendor", "Date", "Value / Cost", "Notes"];
  const assetRows = assets.map((a) => [
    "ASSET",
    a.assetTag ?? a.tag,
    a.name,
    catLabel(a.category as string),
    a.status,
    a.assignedTo ?? "Unassigned",
    fmtDate(a.assignedAt ?? a.purchaseDate),
    a.currentValue ?? a.value ?? 0,
    a.notes,
  ]);
  const maintRows = maintenance.map((m) => [
    "MAINTENANCE",
    m.tag ?? m.assetId,
    m.asset ?? "—",
    m.type,
    m.status,
    m.vendor ?? "—",
    fmtDate(m.scheduledDate ?? m.scheduled),
    m.cost,
    m.notes,
  ]);
  downloadCsv("asset_audit_report", headers, [...assetRows, ...maintRows]);
}

/* ----------------------------------------------------------------------------
 * Module
 * -------------------------------------------------------------------------- */

export function AssetsModule() {
  const { symbol: baseSymbol } = useBaseCurrency();
  const currency = useMoney();
  const { items: assets, isLoading, error: assetsError, query: assetsQuery } = useAssets();
  const isError = !!assetsError;
  const refetch = () => assetsQuery.refetch();
  const { data: stats, isError: statsError, refetch: refetchStats } = useAssetStats();
  const { data: maintenance = [] } = useAssetMaintenance();

  const perm = usePermission("asset", "view");
  const canCreate = useCan("asset", "create");
  const canEdit = useCan("asset", "edit");
  const canDelete = useCan("asset", "delete");
  const canExport = useCan("asset", "export");

  const [assignSheetOpen, setAssignSheetOpen] = React.useState(false);
  const [assignTargetId, setAssignTargetId] = React.useState<string | null>(null);
  const [detailAssetId, setDetailAssetId] = React.useState<string | null>(null);
  const [maintSheetOpen, setMaintSheetOpen] = React.useState(false);
  const [categoryFilter, setCategoryFilter] = React.useState<string | null>(null);
  const [activeTab, setActiveTab] = React.useState("inventory");

  const inventoryColumns = useInventoryColumns(
    (id) => { setAssignTargetId(id); setAssignSheetOpen(true); },
    (id) => setDetailAssetId(id),
    canEdit,
  );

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
    () => categoryCards.map((c) => ({ name: catLabel(c.name), value: c.count, fill: c.color })),
    [categoryCards],
  );

  const assignmentRate = React.useMemo(() => {
    return categoryCards.map((c) => ({
      name: catLabel(c.name),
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
            {canExport && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => exportAuditCsv(assets, maintenance)}>
                <ClipboardCheck className="h-4 w-4" /> Export audit
              </Button>
            )}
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
            {`${perm.hiddenFields.length} field${perm.hiddenFields.length === 1 ? "" : "s"} hidden by your role's permissions. `}
            <span className="ml-1 text-primary">Scope: {perm.scope}</span>
          </p>
        </div>
      )}

      {(isError || statsError) && (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="text-sm font-medium">Failed to load asset dataset</p>
              <p className="text-xs text-amber-700 dark:text-amber-300">An API error occurred while retrieving information from the server.</p>
            </div>
          </div>
          <Button variant="outline" size="sm" className="gap-1.5 border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20" onClick={() => { refetch(); refetchStats(); }}>
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </Button>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Assets" value={stats?.total ?? assets.length} icon={Boxes} tone="primary" />
        <StatCard label="Assigned" value={assignedCount} icon={UserCheck} tone="success"
          changeLabel={`${Math.round((assignedCount / Math.max(assets.length, 1)) * 100)}% of assets in use`} />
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
                    <RotateCcw className="h-3.5 w-3.5" /> Clear filter: {catLabel(categoryFilter)}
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
                  description={canCreate ? "Add your first asset to start tracking inventory." : "Equipment assigned to you shows here."}
                  primaryLabel={canCreate ? "Add asset" : undefined}
                  primaryAction={canCreate ? () => openActionById("create-asset") : undefined}
                />
              ) : (
                <DataTable<Asset>
                  columns={visibleColumns}
                  data={filteredAssets}
                  getRowId={(r) => r.id}
                  onRowClick={(r) => setDetailAssetId(r.id)}
                  searchKeys={["assetTag", "tag", "name", "serialNumber", "serial", "assignedTo", "location"]}
                  searchPlaceholder="Search by tag, name, serial..."
                  pageSize={10}
                  defaultSort={{ key: "assetTag", dir: "asc" }}
                  bulkActions={[
                    { label: "Export selected", onClick: (sel: Asset[]) => exportAssetsCsv(sel) },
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
                        <p className="text-[13px] text-muted-foreground">{catLabel(c.name)}</p>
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
                            <span className="text-muted-foreground">{c.name}</span>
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
                      <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} tickFormatter={(v) => formatCurrencyCompact(v, baseSymbol)} />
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
      {detailAssetId && (
        <AssetDetailSheet
          assetId={detailAssetId}
          assets={assets}
          onClose={() => setDetailAssetId(null)}
          onAssign={(id) => { setDetailAssetId(null); setAssignTargetId(id); setAssignSheetOpen(true); }}
          canEdit={canEdit}
        />
      )}
    </ModuleScaffold>
  );
}

/* ----------------------------------------------------------------------------
 * Inventory columns
 * -------------------------------------------------------------------------- */

/** Taking an asset out of use, or bringing it back. One that is with someone has to be returned first. */
function serviceItems(asset: Asset): RowMenuItem[] {
  const setStatus = (status: "RETIRED" | "AVAILABLE", done: string) =>
    performStatusChange("assets", asset.id, status).then(() => toast.success(`${asset.name} ${done}`), toastError());
  if (asset.status === "RETIRED") {
    return [{ label: "Return to service", icon: ArchiveRestore, onClick: () => void setStatus("AVAILABLE", "is available again") }];
  }
  if (asset.status !== "AVAILABLE") return [];
  return [{
    label: "Retire",
    icon: Archive,
    confirm: {
      title: `Retire ${asset.name}?`,
      description: "It stays on record but can no longer be assigned. You can return it to service later.",
      confirmLabel: "Retire",
      onConfirm: () => void setStatus("RETIRED", "retired"),
    },
  }];
}

function useInventoryColumns(onAssign: (id: string) => void, onViewDetail: (id: string) => void, canEdit: boolean): Column<Asset>[] {
  const currency = useMoney();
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
      cell: (r) => <Badge variant={CAT_TONE[r.category as string] ?? "secondary"} size="sm">{catLabel(r.category as string)}</Badge>,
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
            <EmployeeAvatar name={r.assignedTo} size="xs" />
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
          <Button variant="ghost" size="icon-sm" aria-label="View details" title="View asset details" onClick={() => onViewDetail(r.id)}>
            <Eye className="h-4 w-4" />
          </Button>
          {canEdit && r.status === "ASSIGNED" ? (
            <Button variant="ghost" size="icon-sm" aria-label="Return" title="Return asset"
              onClick={() => openConfirm({
                title: `Return ${r.name}?`,
                description: `${r.assignedTo ?? "The holder"} will be unassigned and the asset marked available.`,
                tone: "primary", confirmLabel: "Return",
                onConfirm: () => unassign({ assetId: r.id }, { onSuccess: () => toast.success("Asset returned"), onError: toastError() }),
              })}>
              <RotateCcw className="h-4 w-4" />
            </Button>
          ) : canEdit && r.status === "AVAILABLE" ? (
            <Button variant="ghost" size="icon-sm" aria-label="Assign" title="Assign asset" onClick={() => onAssign(r.id)}>
              <UserCheck className="h-4 w-4" />
            </Button>
          ) : null}
          <EntityRowActions entity="assets" module="asset" id={r.id} name={r.name} editActionId="create-asset" onView={() => onViewDetail(r.id)} extraItems={serviceItems(r)} />
        </div>
      ),
    },
  ], [onAssign, onViewDetail, unassign, canEdit]);
}

/* ----------------------------------------------------------------------------
 * Assignments tab
 * -------------------------------------------------------------------------- */

function AssignmentsTab({ canEdit }: { canEdit: boolean }) {
  const { data: assignments = [], isLoading, isError, refetch } = useAssetAssignments();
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
            onConfirm: () => unassign({ assetId: r.assetId }, { onSuccess: () => toast.success("Asset returned"), onError: toastError() }),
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
        ) : isError ? (
          <div className="flex flex-col items-center justify-center gap-3 py-12 text-center text-muted-foreground">
            <AlertTriangle className="h-8 w-8 text-amber-500" />
            <p className="text-sm font-medium text-foreground">Failed to load assignments</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}><RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Retry</Button>
          </div>
        ) : assignments.length === 0 ? (
          <EmptyState icon={UserCheck} title="No active assignments" description="Assign an asset from the inventory tab to see it here." />
        ) : (
          <DataTable<AssetAssignment>
            columns={columns} data={assignments} getRowId={(r) => r.id}
            searchKeys={["asset", "tag", "employee"]} searchPlaceholder="Search assignments..."
            pageSize={8} defaultSort={{ key: "assignedAt", dir: "desc" }}
            bulkActions={[{ label: "Export selected", onClick: (sel: AssetAssignment[]) => exportAssignmentsCsv(sel) }]}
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
  const currency = useMoney();
  const { data: records = [], isLoading, isError, refetch } = useAssetMaintenance();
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
              onClick: () => updateMaint({ id: r.id, patch: { status: "Completed" } }, { onSuccess: () => toast.success("Maintenance completed"), onError: toastError() }),
            }] : []),
            ...(r.status === "Scheduled" ? [{
              label: "Start work", icon: Wrench, permissionAction: "edit" as const,
              onClick: () => updateMaint({ id: r.id, patch: { status: "In Progress" } }, { onSuccess: () => toast.success("Maintenance started"), onError: toastError() }),
            }] : []),
            {
              label: "Delete", icon: Trash2, tone: "destructive" as const, permissionAction: "edit" as const,
              confirm: {
                title: `Delete maintenance record?`, description: `This will remove the ${r.type.toLowerCase()} record for ${r.asset}.`,
                tone: "destructive" as const,
                onConfirm: () => deleteMaint(r.id, { onSuccess: () => toast.success("Record deleted"), onError: toastError() }),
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
        ) : isError ? (
          <div className="flex flex-col items-center justify-center gap-3 py-12 text-center text-muted-foreground">
            <AlertTriangle className="h-8 w-8 text-amber-500" />
            <p className="text-sm font-medium text-foreground">Failed to load maintenance records</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}><RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Retry</Button>
          </div>
        ) : records.length === 0 ? (
          <EmptyState icon={Wrench} title="No maintenance scheduled" description="Schedule maintenance to track repairs and inspections." primaryLabel={canEdit ? "Schedule maintenance" : undefined} primaryAction={canEdit ? onSchedule : undefined} />
        ) : (
          <DataTable<AssetMaintenance>
            columns={columns} data={records} getRowId={(r) => r.id}
            searchKeys={["asset", "tag", "vendor", "type"]} searchPlaceholder="Search maintenance..."
            pageSize={8} defaultSort={{ key: "scheduled", dir: "asc" }}
            bulkActions={[{ label: "Export selected", onClick: (sel: AssetMaintenance[]) => exportMaintenanceCsv(sel) }]}
          />
        )}
      </CardContent>
    </Card>
  );
}

/* ----------------------------------------------------------------------------
 * Asset Detail Sheet — displaying per-asset info, maintenance, & history
 * -------------------------------------------------------------------------- */

function AssetDetailSheet({
  assetId, assets, onClose, onAssign, canEdit,
}: {
  assetId: string;
  assets: Asset[];
  onClose: () => void;
  onAssign: (id: string) => void;
  canEdit: boolean;
}) {
  const currency = useMoney();
  const asset = assets.find((a) => a.id === assetId);
  const { data: history = [], isLoading: historyLoading } = useAssetHistory(assetId);
  const { data: maintenanceList = [] } = useAssetMaintenance();
  const assetMaintenance = maintenanceList.filter((m) => m.assetId === assetId);

  const Icon = catIcon(asset?.category ?? "other");

  return (
    <OrbitaSheet open onOpenChange={(v) => !v && onClose()}>
      <OrbitaSheetContent size="lg" side="right">
        <OrbitaSheetHeader
          title={asset?.name ?? "Asset Details"}
          description={asset ? `${asset.assetTag ?? asset.tag} · ${catLabel(asset.category as string)}` : undefined}
          icon={<Icon className="h-5 w-5" />}
        />
        <OrbitaSheetBody className="space-y-6 p-6">
          {!asset ? (
            <div className="py-12 text-center text-muted-foreground">Asset not found.</div>
          ) : (
            <React.Fragment>
              {/* Header overview */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-muted/40 p-4">
                <div className="flex items-center gap-3">
                  <div className={cn("flex h-12 w-12 items-center justify-center rounded-xl ring-1", catToneClass(asset.category as string))}>
                    <Icon className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-foreground">{asset.name}</h3>
                    <p className="text-xs text-muted-foreground">Tag: <code className="font-mono">{asset.assetTag ?? asset.tag}</code> · Serial: <code className="font-mono">{asset.serialNumber ?? asset.serial ?? "—"}</code></p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={STATUS_TONE[asset.status]} dot>{STATUS_LABEL[asset.status]}</Badge>
                  <Badge variant={COND_TONE_PROD[condUpper(asset.condition)] ?? "secondary"}>{condLabel(asset.condition)}</Badge>
                  {canEdit && asset.status === "AVAILABLE" && (
                    <Button size="sm" className="gap-1.5" onClick={() => onAssign(asset.id)}>
                      <UserCheck className="h-3.5 w-3.5" /> Assign
                    </Button>
                  )}
                </div>
              </div>

              {/* Property Grid */}
              <div className="grid grid-cols-2 gap-4 rounded-xl border border-border p-4 sm:grid-cols-3">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Current Holder</p>
                  <p className="mt-1 text-xs font-semibold text-foreground">{asset.assignedTo ?? "Unassigned"}</p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Assigned Date</p>
                  <p className="mt-1 text-xs font-semibold text-foreground">{fmtDate(asset.assignedAt)}</p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Expected Return</p>
                  <p className="mt-1 text-xs font-semibold text-foreground">{fmtDate(asset.expectedReturnDate)}</p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Location</p>
                  <p className="mt-1 text-xs font-semibold text-foreground">{asset.location ?? "—"}</p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Purchase Cost</p>
                  <p className="mt-1 text-xs font-semibold tabular-nums text-foreground">{currency(asset.purchasePrice ?? asset.purchaseCost ?? 0)}</p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Current Value</p>
                  <p className="mt-1 text-xs font-semibold tabular-nums text-foreground">{currency(asset.currentValue ?? asset.value ?? 0)}</p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Purchase Date</p>
                  <p className="mt-1 text-xs font-semibold text-foreground">{fmtDate(asset.purchaseDate)}</p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Vendor</p>
                  <p className="mt-1 text-xs font-semibold text-foreground">{asset.vendor ?? "—"}</p>
                </div>
              </div>

              {asset.notes && (
                <div className="rounded-xl border border-border p-3 text-xs">
                  <p className="font-medium text-muted-foreground">Notes:</p>
                  <p className="mt-1 text-foreground">{asset.notes}</p>
                </div>
              )}

              {/* Tabs for History & Maintenance */}
              <Tabs defaultValue="history">
                <TabsList className="w-full">
                  <TabsTrigger value="history" className="flex-1 gap-1.5"><History className="h-3.5 w-3.5" /> Audit History ({history.length})</TabsTrigger>
                  <TabsTrigger value="maintenance" className="flex-1 gap-1.5"><Wrench className="h-3.5 w-3.5" /> Maintenance ({assetMaintenance.length})</TabsTrigger>
                </TabsList>

                <TabsContent value="history" className="mt-3">
                  {historyLoading ? (
                    <div className="flex justify-center py-8"><span className="h-6 w-6 animate-spin rounded-full border-2 border-primary/30 border-t-primary" /></div>
                  ) : history.length === 0 ? (
                    <p className="py-8 text-center text-xs text-muted-foreground">No audit events recorded for this asset.</p>
                  ) : (
                    <div className="relative space-y-4 border-l-2 border-border pl-4">
                      {history.map((h) => (
                        <div key={h.id} className="relative text-xs">
                          <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-primary ring-4 ring-background" />
                          <div className="flex items-center justify-between font-medium">
                            <span className="text-foreground">{h.action.replace("_", " ")}</span>
                            <span className="tabular-nums text-muted-foreground">{fmtDate(h.createdAt)}</span>
                          </div>
                          {h.employee && <p className="text-muted-foreground">Holder: <span className="font-medium text-foreground">{h.employee}</span></p>}
                          {h.by && <p className="text-muted-foreground">By: {h.by}</p>}
                          {h.newStatus && <p className="text-muted-foreground">Status: {h.previousStatus ? `${h.previousStatus} → ` : ""}<span className="font-medium text-foreground">{h.newStatus}</span></p>}
                          {h.notes && <p className="mt-1 rounded bg-muted/50 p-1.5 text-muted-foreground">{h.notes}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="maintenance" className="mt-3">
                  {assetMaintenance.length === 0 ? (
                    <p className="py-8 text-center text-xs text-muted-foreground">No maintenance records for this asset.</p>
                  ) : (
                    <div className="space-y-2">
                      {assetMaintenance.map((m) => (
                        <div key={m.id} className="flex items-center justify-between rounded-lg border border-border p-3 text-xs">
                          <div>
                            <div className="flex items-center gap-2 font-medium text-foreground">
                              <span>{m.type}</span>
                              <Badge variant={MAINT_TONE[m.status] ?? "secondary"} size="sm">{m.status}</Badge>
                            </div>
                            <p className="text-muted-foreground">Scheduled: {fmtDate(m.scheduledDate ?? m.scheduled)} {m.vendor ? `· ${m.vendor}` : ""}</p>
                            {m.notes && <p className="mt-1 text-muted-foreground">{m.notes}</p>}
                          </div>
                          <span className="tabular-nums font-semibold text-foreground">{currency(m.cost)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            </React.Fragment>
          )}
        </OrbitaSheetBody>
      </OrbitaSheetContent>
    </OrbitaSheet>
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
  const [condition, setCondition] = React.useState<string>(assets.find((a) => a.id === presetAssetId)?.condition ?? "GOOD");
  const [expectedReturn, setExpectedReturn] = React.useState("");
  const [notes, setNotes] = React.useState("");

  const assignable = assets.filter((a) => a.status === "AVAILABLE" || a.id === presetAssetId);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetId || !employeeId) { toast.error("Pick an asset and an employee"); return; }
    assign(
      { assetId, employeeId, condition, expectedReturn: expectedReturn || undefined, notes: notes || undefined },
      { onSuccess: () => { toast.success("Asset assigned"); onClose(); }, onError: toastError("Failed to assign") },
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
              <select value={assetId} required disabled={!!presetAssetId}
                onChange={(e) => {
                  setAssetId(e.target.value);
                  setCondition(assets.find((a) => a.id === e.target.value)?.condition ?? "GOOD");
                }}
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
                {employees.filter((emp) => !hasLeft(emp)).map((emp) => (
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
                <input type="date" min={format(new Date(), "yyyy-MM-dd")} value={expectedReturn} onChange={(e) => setExpectedReturn(e.target.value)}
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
  const { code: currencyCode } = useBaseCurrency();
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
      { onSuccess: () => { toast.success("Maintenance scheduled"); onClose(); }, onError: toastError("Failed to schedule") },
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
                <label className="text-[13px] font-medium text-foreground">Cost ({currencyCode})</label>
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
