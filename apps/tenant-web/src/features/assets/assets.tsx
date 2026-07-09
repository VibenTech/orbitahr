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
import { usePermission } from "@/hooks/use-permission";
import { ShieldCheck, Lock } from "lucide-react";
import {
  Boxes,
  Plus,
  UserCheck,
  ClipboardCheck,
  Monitor,
  Armchair,
  Car,
  Wrench,
  Package,
  MapPin,
  Eye,
  CalendarClock,
  TrendingDown,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn } from "@/lib/utils";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { openConfirm } from "@/lib/orbita/modal-store";
import { EntityRowActions, RowActions, RowActionPresets } from "@/components/shared/row-actions";
import { performBulkDelete } from "@/services/crud-dispatcher";
import { toast } from "sonner";
import { useAssets } from "@/hooks/use-entities";
import type { Asset, AssetCategory, AssetStatus } from "@/types";

/* ----------------------------------------------------------------------------
 * Display helpers
 * -------------------------------------------------------------------------- */

const currency = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
};

const CAT_TONE: Record<AssetCategory, "info" | "warning" | "success" | "secondary"> = {
  it: "info",
  furniture: "warning",
  vehicle: "success",
  equipment: "secondary",
  other: "secondary",
};

const CAT_ICON: Record<AssetCategory, LucideIcon> = {
  it: Monitor,
  furniture: Armchair,
  vehicle: Car,
  equipment: Wrench,
  other: Package,
};

const STATUS_TONE: Record<AssetStatus, "default" | "success" | "warning" | "secondary"> = {
  assigned: "default",
  available: "success",
  "in-repair": "warning",
  retired: "secondary",
};

const STATUS_LABEL: Record<AssetStatus, string> = {
  assigned: "Assigned",
  available: "Available",
  "in-repair": "In repair",
  retired: "Retired",
};

const CAT_TONE_CLASS: Record<AssetCategory, string> = {
  it: "bg-info/10 text-info ring-info/20",
  furniture: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
  vehicle: "bg-success/10 text-success ring-success/20",
  equipment: "bg-secondary text-foreground ring-border",
  other: "bg-secondary text-foreground ring-border",
};

/* ----------------------------------------------------------------------------
 * Static reference data (assignments & maintenance are not Asset entities)
 * -------------------------------------------------------------------------- */

type Assignment = {
  id: string;
  asset: string;
  tag: string;
  employee: string;
  assigned: string;
  expectedReturn: string | null;
  condition: "New" | "Excellent" | "Good" | "Fair" | "Damaged";
};

const ASSIGNMENTS: Assignment[] = [
  { id: "as1", asset: 'MacBook Pro 16" M3 Max', tag: "AST-1001", employee: "Sarah Chen", assigned: "Jan 14, 2024", expectedReturn: null, condition: "Excellent" },
  { id: "as2", asset: "MacBook Pro 14\" M3", tag: "AST-1002", employee: "Diego Torres", assigned: "Jan 14, 2024", expectedReturn: null, condition: "Good" },
  { id: "as3", asset: "Tesla Model 3 (Fleet 02)", tag: "AST-1006", employee: "Tom Walsh", assigned: "Sep 16, 2023", expectedReturn: "Sep 16, 2025", condition: "Good" },
  { id: "as4", asset: "Canon EOS R6", tag: "AST-1009", employee: "Lila Park", assigned: "Dec 06, 2023", expectedReturn: "Jun 06, 2025", condition: "Excellent" },
  { id: "as5", asset: "iPhone 15 Pro", tag: "AST-1007", employee: "Aisha Khan", assigned: "Oct 04, 2023", expectedReturn: null, condition: "New" },
  { id: "as6", asset: "Herman Miller Aeron", tag: "AST-1004", employee: "Priya Patel", assigned: "Mar 20, 2023", expectedReturn: null, condition: "Good" },
  { id: "as7", asset: "Bose QuietComfort", tag: "AST-1014", employee: "Felipe Costa", assigned: "Apr 12, 2024", expectedReturn: null, condition: "New" },
  { id: "as8", asset: "Office Chair — Steelcase", tag: "AST-1011", employee: "Omar Haddad", assigned: "Feb 20, 2024", expectedReturn: null, condition: "Fair" },
  { id: "as9", asset: "MacBook Air M2", tag: "AST-1012", employee: "Elena Rossi", assigned: "Mar 06, 2024", expectedReturn: null, condition: "Excellent" },
];

type Maintenance = {
  id: string;
  asset: string;
  tag: string;
  type: "Preventive" | "Repair" | "Inspection" | "Upgrade";
  scheduled: string;
  status: "Scheduled" | "In Progress" | "Completed" | "Overdue";
  cost: number;
  vendor: string;
};

const MAINTENANCE: Maintenance[] = [
  { id: "m1", asset: "iPad Pro 12.9", tag: "AST-1008", type: "Repair", scheduled: "Apr 18, 2025", status: "In Progress", cost: 280, vendor: "Apple Authorized — SF" },
  { id: "m2", asset: "Tesla Model 3 (Fleet 02)", tag: "AST-1006", type: "Preventive", scheduled: "May 02, 2025", status: "Scheduled", cost: 420, vendor: "Tesla Service — NYC" },
  { id: "m3", asset: "Canon EOS R6", tag: "AST-1009", type: "Inspection", scheduled: "Apr 10, 2025", status: "Completed", cost: 80, vendor: "In-house" },
  { id: "m4", asset: 'MacBook Pro 16" M3 Max', tag: "AST-1001", type: "Upgrade", scheduled: "Apr 22, 2025", status: "Scheduled", cost: 199, vendor: "Apple Authorized — SF" },
  { id: "m5", asset: "Herman Miller Aeron", tag: "AST-1004", type: "Repair", scheduled: "Apr 05, 2025", status: "Overdue", cost: 150, vendor: "Herman Miller Service" },
  { id: "m6", asset: 'Dell U2723QE 27"', tag: "AST-1003", type: "Inspection", scheduled: "May 14, 2025", status: "Scheduled", cost: 0, vendor: "In-house" },
  { id: "m7", asset: "Poly Studio P15 Webcam", tag: "AST-1010", type: "Preventive", scheduled: "Apr 12, 2025", status: "Completed", cost: 0, vendor: "In-house" },
  { id: "m8", asset: "Office Chair — Steelcase", tag: "AST-1011", type: "Repair", scheduled: "Apr 28, 2025", status: "Scheduled", cost: 120, vendor: "Steelcase Service" },
];

const COND_TONE: Record<Assignment["condition"], "success" | "info" | "warning" | "destructive"> = {
  New: "success",
  Excellent: "info",
  Good: "info",
  Fair: "warning",
  Damaged: "destructive",
};

const MAINT_TONE: Record<Maintenance["status"], "secondary" | "info" | "success" | "destructive"> = {
  Scheduled: "secondary",
  "In Progress": "info",
  Completed: "success",
  Overdue: "destructive",
};

const DEPRECIATION = [
  { year: "Y0", value: 762_000 },
  { year: "Y1", value: 610_000 },
  { year: "Y2", value: 488_000 },
  { year: "Y3", value: 390_000 },
  { year: "Y4", value: 312_000 },
  { year: "Y5", value: 250_000 },
];

const tooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  fontSize: 13,
  boxShadow: "var(--shadow-lg)",
};

/* ----------------------------------------------------------------------------
 * Columns (inventory uses live Asset entity; assignments/maintenance static)
 * -------------------------------------------------------------------------- */

const COND_TONE_PROD: Record<string, "success" | "info" | "warning" | "destructive" | "secondary"> = {
  NEW: "success",
  EXCELLENT: "info",
  GOOD: "info",
  FAIR: "warning",
  POOR: "destructive",
};

const condUpper = (c?: string) => (c ?? "GOOD").toUpperCase();
const condLabel = (c?: string) => {
  const u = condUpper(c);
  return u.charAt(0) + u.slice(1).toLowerCase();
};

function useInventoryColumns(): Column<Asset>[] {
  return React.useMemo(() => [
    {
      key: "assetTag",
      header: "Asset Tag",
      sticky: true,
      sortValue: (r) => r.assetTag ?? r.tag ?? "",
      cell: (r) => {
        const Icon = CAT_ICON[r.category];
        return (
          <div className="flex items-center gap-2.5">
            <div className={cn("flex h-8 w-8 items-center justify-center rounded-lg ring-1", CAT_TONE_CLASS[r.category])}>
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
      key: "category",
      header: "Category",
      sortValue: (r) => r.category,
      cell: (r) => <Badge variant={CAT_TONE[r.category]} size="sm">{capitalize(r.category)}</Badge>,
    },
    {
      key: "serialNumber",
      header: "Serial Number",
      sortValue: (r) => r.serialNumber ?? r.serial ?? "",
      cell: (r) => <code className="text-[12px] tabular-nums text-muted-foreground">{r.serialNumber ?? r.serial ?? "—"}</code>,
    },
    {
      key: "condition",
      header: "Condition",
      sortValue: (r) => condUpper(r.condition),
      cell: (r) => (
        <Badge variant={COND_TONE_PROD[condUpper(r.condition)] ?? "secondary"} size="sm">
          {condLabel(r.condition)}
        </Badge>
      ),
    },
    {
      key: "assignedToId",
      header: "Assigned To",
      sortValue: (r) => r.assignedTo ?? r.assignedToId ?? "—",
      cell: (r) =>
        (r.assignedTo ?? r.assignedToId) ? (
          <div className="flex items-center gap-2">
            <Avatar name={r.assignedTo ?? `Employee ${r.assignedToId}`} size="xs" />
            <span className="text-[13px]">{r.assignedTo ?? r.assignedToId}</span>
          </div>
        ) : (
          <span className="text-[12px] text-muted-foreground">— Unassigned —</span>
        ),
    },
    {
      key: "assignedAt",
      header: "Assigned At",
      sortValue: (r) => r.assignedAt ?? "",
      cell: (r) =>
        r.assignedAt ? (
          <span className="tabular-nums text-[13px] text-muted-foreground">{fmtDate(r.assignedAt)}</span>
        ) : (
          <span className="text-[12px] text-muted-foreground">—</span>
        ),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (r) => r.status,
      cell: (r) => <Badge variant={STATUS_TONE[r.status]} dot>{STATUS_LABEL[r.status]}</Badge>,
    },
    {
      key: "location",
      header: "Location",
      sortValue: (r) => r.location ?? "",
      cell: (r) => (
        <span className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground">
          <MapPin className="h-3.5 w-3.5" />
          {r.location}
        </span>
      ),
    },
    {
      key: "purchasePrice",
      header: "Purchase Price",
      align: "right",
      sortValue: (r) => r.purchasePrice ?? r.purchaseCost ?? 0,
      cell: (r) => <span className="tabular-nums text-[13px] text-muted-foreground">{currency(r.purchasePrice ?? r.purchaseCost ?? 0)}</span>,
    },
    {
      key: "currentValue",
      header: "Current Value",
      align: "right",
      sortValue: (r) => r.currentValue ?? r.value ?? 0,
      cell: (r) => <span className="tabular-nums font-medium">{currency(r.currentValue ?? r.value ?? 0)}</span>,
    },
    {
      key: "purchase",
      header: "Purchased",
      sortValue: (r) => r.purchaseDate ?? "",
      cell: (r) => <span className="tabular-nums text-[13px] text-muted-foreground">{fmtDate(r.purchaseDate ?? "")}</span>,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="icon-sm" aria-label="View" onClick={() => toast.success(`Opening ${r.name}…`)}>
            <Eye className="h-4 w-4" />
          </Button>
          <EntityRowActions
            entity="assets"
            id={r.id}
            name={r.name}
            editActionId="create-asset"
          />
        </div>
      ),
    },
  ], []);
}

const assignmentColumns: Column<Assignment>[] = [
  {
    key: "asset",
    header: "Asset",
    sortValue: (r) => r.asset,
    cell: (r) => (
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15">
          <Package className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-foreground">{r.asset}</p>
          <p className="text-[11px] tabular-nums text-muted-foreground">{r.tag}</p>
        </div>
      </div>
    ),
  },
  {
    key: "employee",
    header: "Employee",
    sortValue: (r) => r.employee,
    cell: (r) => (
      <div className="flex items-center gap-2">
        <Avatar name={r.employee} size="xs" />
        <span className="text-[13px]">{r.employee}</span>
      </div>
    ),
  },
  {
    key: "assigned",
    header: "Assigned",
    sortValue: (r) => r.assigned,
    cell: (r) => <span className="tabular-nums text-[13px]">{r.assigned}</span>,
  },
  {
    key: "expectedReturn",
    header: "Expected Return",
    sortValue: (r) => r.expectedReturn ?? "—",
    cell: (r) =>
      r.expectedReturn ? (
        <span className="tabular-nums text-[13px] text-muted-foreground">{r.expectedReturn}</span>
      ) : (
        <span className="text-[12px] text-muted-foreground">— Indefinite —</span>
      ),
  },
  {
    key: "condition",
    header: "Condition",
    sortValue: (r) => r.condition,
    cell: (r) => <Badge variant={COND_TONE[r.condition]} size="sm">{r.condition}</Badge>,
  },
  {
    key: "actions",
    header: "Actions",
    align: "right",
    hideable: false,
    cell: (r) => (
      <Button
        variant="outline"
        size="sm"
        className="gap-1.5"
        onClick={() =>
          openConfirm({
            title: `Request return of ${r.asset}?`,
            description: `${r.employee} will be notified to return the asset.`,
            tone: "primary",
            confirmLabel: "Request return",
            onConfirm: () => {},
          })
        }
      >
        <UserCheck className="h-3.5 w-3.5" /> Return
      </Button>
    ),
  },
];

const maintColumns: Column<Maintenance>[] = [
  {
    key: "asset",
    header: "Asset",
    sortValue: (r) => r.asset,
    cell: (r) => (
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-1 ring-warning/25">
          <Wrench className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-foreground">{r.asset}</p>
          <p className="text-[11px] tabular-nums text-muted-foreground">{r.tag}</p>
        </div>
      </div>
    ),
  },
  {
    key: "type",
    header: "Type",
    sortValue: (r) => r.type,
    cell: (r) => <Badge variant="secondary" size="sm">{r.type}</Badge>,
  },
  {
    key: "scheduled",
    header: "Scheduled",
    sortValue: (r) => r.scheduled,
    cell: (r) => (
      <span className="inline-flex items-center gap-1.5 text-[13px]">
        <CalendarClock className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="tabular-nums">{r.scheduled}</span>
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    sortValue: (r) => r.status,
    cell: (r) => <Badge variant={MAINT_TONE[r.status]} dot>{r.status}</Badge>,
  },
  {
    key: "vendor",
    header: "Vendor",
    sortValue: (r) => r.vendor,
    cell: (r) => <span className="text-[13px] text-muted-foreground">{r.vendor}</span>,
  },
  {
    key: "cost",
    header: "Cost",
    align: "right",
    sortValue: (r) => r.cost,
    cell: (r) => <span className="tabular-nums font-medium">{currency(r.cost)}</span>,
  },
  {
    key: "actions",
    header: "Actions",
    align: "right",
    hideable: false,
    cell: (r) => (
      <div className="flex items-center justify-end">
        <RowActions items={RowActionPresets.generic(r.asset)} />
      </div>
    ),
  },
];

/* ----------------------------------------------------------------------------
 * Module
 * -------------------------------------------------------------------------- */

export function AssetsModule() {
  // ─── TanStack Query data ────────────────────────────────────
  const { items: assets, isLoading } = useAssets();

  // RBAC: field-level permissions for asset view
  const perm = usePermission("asset", "view");
  const inventoryColumns = useInventoryColumns();

  // Map column keys to RBAC field ids
  const COL_FIELD_MAP: Record<string, string> = {
    assetTag: "name", category: "category", serialNumber: "serial_no", assignedToId: "assigned_date",
    assignedAt: "assigned_date", condition: "condition", status: "condition", location: "location",
    purchasePrice: "purchase_cost", currentValue: "value", purchase: "purchase_cost", actions: "actions",
  };
  const visibleColumns = perm.allowed
    ? inventoryColumns.filter((c) => c.key === "actions" || perm.visibleFields.includes(COL_FIELD_MAP[c.key] ?? c.key))
    : [];

  // ─── KPI stats (computed from live data) ─────────────────────
  const assignedCount = assets.filter((a) => a.status === "assigned").length;
  const availableCount = assets.filter((a) => a.status === "available").length;
  const inRepairCount = assets.filter((a) => a.status === "in-repair").length;

  // ─── Derived: category cards & charts from live data ─────────
  const categoryCards = React.useMemo(() => {
    const map = new Map<AssetCategory, { count: number; value: number }>();
    for (const a of assets) {
      const prev = map.get(a.category) ?? { count: 0, value: 0 };
      map.set(a.category, { count: prev.count + 1, value: prev.value + a.value });
    }
    const toneMap: Record<AssetCategory, string> = {
      it: "bg-info/10 text-info ring-info/20",
      furniture: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
      vehicle: "bg-success/10 text-success ring-success/20",
      equipment: "bg-secondary text-foreground ring-border",
      other: "bg-secondary text-foreground ring-border",
    };
    const colorMap: Record<AssetCategory, string> = {
      it: "oklch(0.55 0.18 255)",
      furniture: "oklch(0.74 0.16 75)",
      vehicle: "oklch(0.62 0.15 150)",
      equipment: "oklch(0.6 0.14 280)",
      other: "oklch(0.7 0.15 200)",
    };
    return Array.from(map.entries()).map(([name, { count, value }], i) => ({
      id: `c${i}`,
      name,
      count,
      value,
      color: colorMap[name],
      tone: toneMap[name],
    }));
  }, [assets]);

  const assetsByCat = React.useMemo(
    () => categoryCards.map((c) => ({ name: c.name, value: c.count, fill: c.color })),
    [categoryCards],
  );

  const assignmentRate = React.useMemo(() => {
    return categoryCards.map((c) => {
      const assigned = assets.filter((a) => a.category === c.name && a.status === "assigned").length;
      const available = assets.filter((a) => a.category === c.name && a.status === "available").length;
      return { name: c.name, assigned, available };
    });
  }, [assets, categoryCards]);

  return (
    <ModuleScaffold>
      <PageHeader
        title="Assets"
        description="Equipment and inventory tracking"
        icon={<Boxes className="h-5 w-5" />}
        breadcrumbs={[{ label: "Resources" }, { label: "Assets" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openActionById("assign-asset")}>
              <UserCheck className="h-4 w-4" /> Assign
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Asset audit opened")}>
              <ClipboardCheck className="h-4 w-4" /> Audit
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-asset")}>
              <Plus className="h-4 w-4" /> Add asset
            </Button>
          </React.Fragment>
        }
      />

      {/* RBAC access banner */}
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
        <div className="flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 p-3 mb-4">
          <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
          <p className="text-[13px] text-muted-foreground">
            <span className="font-medium text-foreground">Field-level restrictions active:</span>{" "}
            {perm.hiddenFields.length} field(s) hidden by your role&apos;s permissions.
            <span className="ml-1 text-primary">Scope: {perm.scope}</span>
          </p>
        </div>
      )}

      {/* KPI row — computed from live data */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Assets" value={assets.length} change={3} changeLabel="vs last qtr" icon={Boxes} tone="primary" />
        <StatCard label="Assigned" value={assignedCount} change={4} changeLabel={assets.length > 0 ? `${Math.round((assignedCount / assets.length) * 100)}% utilization` : "0% utilization"} icon={UserCheck} tone="success" />
        <StatCard label="Available" value={availableCount} icon={Package} tone="info" />
        <StatCard label="In Repair" value={inRepairCount} icon={Wrench} tone="warning"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">2 overdue</span>
              <button className="font-medium text-primary hover:underline">Review →</button>
            </div>
          }
        />
      </div>

      <Tabs defaultValue="inventory" className="mt-6">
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
              <CardTitle>Asset Inventory</CardTitle>
              <CardDescription>All tracked assets across locations</CardDescription>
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
                  primaryLabel="Add asset"
                  primaryAction={() => openActionById("create-asset")}
                />
              ) : (
                <DataTable<Asset>
                  columns={visibleColumns}
                  data={assets}
                  getRowId={(r) => r.id}
                  searchKeys={["assetTag", "tag", "name", "serialNumber", "serial", "assignedTo", "assignedToId", "location"]}
                  searchPlaceholder="Search by tag, name, serial..."
                  pageSize={10}
                  defaultSort={{ key: "assetTag", dir: "asc" }}
                  bulkActions={[
                    { label: "Assign", onClick: () => openActionById("assign-asset") },
                    { label: "Export", onClick: () => quickExport("assets") },
                    {
                      label: "Delete",
                      onClick: async (sel) => {
                        await performBulkDelete("assets", sel.map((r) => r.id));
                      },
                      variant: "destructive",
                    },
                  ]}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ASSIGNMENTS */}
        <TabsContent value="assignments">
          <Card>
            <CardHeader>
              <CardTitle>Active Assignments</CardTitle>
              <CardDescription>Assets currently checked out to employees</CardDescription>
            </CardHeader>
            <CardContent>
              <DataTable<Assignment>
                columns={assignmentColumns}
                data={ASSIGNMENTS}
                getRowId={(r) => r.id}
                searchKeys={["asset", "tag", "employee"]}
                searchPlaceholder="Search assignments..."
                pageSize={8}
                defaultSort={{ key: "assigned", dir: "desc" }}
                bulkActions={[
                  { label: "Request return", onClick: (sel) => toast.success(`Return requested for ${sel.length} asset${sel.length > 1 ? "s" : ""}`) },
                  { label: "Export", onClick: () => quickExport("assignments") },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* CATEGORIES */}
        <TabsContent value="categories">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categoryCards.map((c) => {
              const Icon = CAT_ICON[c.name as AssetCategory];
              return (
                <Card key={c.id} interactive>
                  <CardContent className="flex flex-col gap-3 p-5">
                    <div className="flex items-center justify-between">
                      <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl ring-1", c.tone)}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ background: c.color }}
                      />
                    </div>
                    <div>
                      <p className="text-[13px] text-muted-foreground">{capitalize(c.name)}</p>
                      <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{c.count}</p>
                      <p className="text-[12px] text-muted-foreground">{currency(c.value)} total value</p>
                    </div>
                    <div className="mt-1 border-t border-border pt-3">
                      <Button variant="ghost" size="sm" className="w-full justify-between text-[13px]" onClick={() => toast.success(`Filtering to ${c.name} assets…`)}>
                        View assets <ChevronRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {/* MAINTENANCE */}
        <TabsContent value="maintenance">
          <Card>
            <CardHeader>
              <CardTitle>Maintenance Schedule</CardTitle>
              <CardDescription>Upcoming and completed maintenance events</CardDescription>
            </CardHeader>
            <CardContent>
              <DataTable<Maintenance>
                columns={maintColumns}
                data={MAINTENANCE}
                getRowId={(r) => r.id}
                searchKeys={["asset", "tag", "vendor", "type"]}
                searchPlaceholder="Search maintenance..."
                pageSize={8}
                defaultSort={{ key: "scheduled", dir: "asc" }}
                bulkActions={[
                  { label: "Reschedule", onClick: (sel) => toast.success(`Reschedule opened for ${sel.length} ticket${sel.length > 1 ? "s" : ""}`) },
                  { label: "Export", onClick: () => quickExport("maintenance") },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* REPORTS */}
        <TabsContent value="reports" className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Assets by category */}
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>Assets by Category</CardTitle>
                <CardDescription>Distribution of {assets.length} tracked assets</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4">
                  <div className="h-[200px] w-[200px] shrink-0 overflow-hidden">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={assetsByCat}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={56}
                          outerRadius={88}
                          paddingAngle={2}
                        >
                          {assetsByCat.map((entry, i) => (
                            <Cell key={i} fill={entry.fill} stroke="var(--card)" strokeWidth={2} />
                          ))}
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
              </CardContent>
            </Card>

            {/* Value depreciation */}
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>Value Depreciation</CardTitle>
                <CardDescription>5-year straight-line depreciation forecast</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[240px] w-full overflow-hidden">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={DEPRECIATION} margin={{ left: -8, right: 8, top: 8, bottom: 0 }}>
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

          {/* Assignment rate */}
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
                    <Bar dataKey="assigned" stackId="a" fill="oklch(0.55 0.18 255)" radius={[0, 0, 0, 0]} maxBarSize={56} />
                    <Bar dataKey="available" stackId="a" fill="oklch(0.62 0.15 150)" radius={[4, 4, 0, 0]} maxBarSize={56} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 flex items-center justify-center gap-6 text-[12px]">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ background: "oklch(0.55 0.18 255)" }} />
                  <span className="text-muted-foreground">Assigned</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ background: "oklch(0.62 0.15 150)" }} />
                  <span className="text-muted-foreground">Available</span>
                </span>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}
