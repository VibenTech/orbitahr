"use client";

import * as React from "react";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { DataTable, type Column } from "@/components/shared/data-table";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import {
  ScrollText,
  Download,
  Settings2,
  Activity,
  Users,
  AlertTriangle,
  Lock,
  Search,
  Server,
  Monitor,
  Eye,
  Clipboard,
  ArrowRight,
} from "lucide-react";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { quickExport } from "@/lib/orbita/action-registry";
import { RowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { useAuditLogs } from "@/hooks/use-entities";
import type { AuditLog } from "@/types";

/* ----------------------------------------------------------------------------
 * Types & data
 * -------------------------------------------------------------------------- */

type Action = string;
type Severity = "Info" | "Warning" | "Critical";

type AuditEvent = {
  id: string;
  timestamp: string;
  actor: string;
  action: Action;
  resource: string;
  resourceId: string;
  ip: string;
  severity: Severity;
  summary: string;
};

/** Normalize a backend LogSeverity (INFO/WARNING/CRITICAL) to the UI label. */
function normalizeSeverity(s: string | undefined): Severity {
  switch ((s ?? "").toUpperCase()) {
    case "CRITICAL":
      return "Critical";
    case "WARNING":
      return "Warning";
    default:
      return "Info";
  }
}

/** Title-case a raw action string ("login_failed" → "Login Failed"). */
function formatAction(a: string | undefined): string {
  const raw = (a ?? "").replace(/[_-]+/g, " ").trim();
  if (!raw) return "—";
  return raw.replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatTimestamp(ts: string | undefined): string {
  if (!ts) return "—";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return ts;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

/** Map an API AuditLog row (see routes/audit-logs.ts transformAuditLog) to the table shape. */
function toEvent(row: AuditLog): AuditEvent {
  return {
    id: row.id,
    timestamp: formatTimestamp(row.timestamp),
    actor: row.actor || "System",
    action: formatAction(row.action),
    resource: row.resource || "—",
    resourceId: row.resourceId || "—",
    ip: row.ipAddress || "—",
    severity: normalizeSeverity(row.severity),
    summary: row.summary || "",
  };
}

const ACTION_TONE: Record<string, "success" | "info" | "warning" | "destructive" | "secondary" | "default"> = {
  Create: "success",
  Update: "info",
  Delete: "destructive",
  Login: "secondary",
  Export: "warning",
  "Login Failed": "destructive",
};

const SEVERITY_TONE: Record<Severity, "secondary" | "warning" | "destructive"> = {
  Info: "secondary",
  Warning: "warning",
  Critical: "destructive",
};

/* ----------------------------------------------------------------------------
 * Columns
 * -------------------------------------------------------------------------- */

const columns: Column<AuditEvent>[] = [
  {
    key: "timestamp",
    header: "Timestamp",
    sticky: true,
    sortValue: (r) => r.timestamp,
    cell: (r) => (
      <span className="tabular-nums text-[13px] font-medium text-foreground whitespace-nowrap">
        {r.timestamp}
      </span>
    ),
  },
  {
    key: "actor",
    header: "Actor",
    sortValue: (r) => r.actor,
    cell: (r) => (
      <div className="flex items-center gap-2">
        <EmployeeAvatar name={r.actor === "System" ? "SY" : r.actor} size="xs" />
        <span className="text-[13px] font-medium text-foreground">{r.actor}</span>
      </div>
    ),
  },
  {
    key: "action",
    header: "Action",
    sortValue: (r) => r.action,
    cell: (r) => <Badge variant={ACTION_TONE[r.action] ?? "default"} size="sm">{r.action}</Badge>,
  },
  {
    key: "resource",
    header: "Resource",
    sortValue: (r) => r.resource,
    cell: (r) => (
      <span className="inline-flex items-center gap-1.5 text-[13px] text-foreground">
        <Server className="h-3.5 w-3.5 text-muted-foreground" />
        {r.resource}
      </span>
    ),
  },
  {
    key: "resourceId",
    header: "Resource ID",
    sortValue: (r) => r.resourceId,
    cell: (r) => (
      <code className="rounded bg-muted px-1.5 py-0.5 text-[12px] tabular-nums text-foreground">
        {r.resourceId}
      </code>
    ),
  },
  {
    key: "ip",
    header: "IP Address",
    sortValue: (r) => r.ip,
    cell: (r) => (
      <span className="inline-flex items-center gap-1.5 text-[13px] tabular-nums text-muted-foreground">
        <Monitor className="h-3.5 w-3.5" />
        {r.ip}
      </span>
    ),
  },
  {
    key: "severity",
    header: "Severity",
    sortValue: (r) => r.severity,
    cell: (r) => <Badge variant={SEVERITY_TONE[r.severity]} dot>{r.severity}</Badge>,
  },
  {
    key: "summary",
    header: "Summary",
    cell: (r) => (
      <span
        className="block max-w-[420px] truncate text-[13px] text-muted-foreground"
        title={r.summary}
      >
        {r.summary}
      </span>
    ),
    headerClassName: "min-w-[260px]",
  },
  {
    key: "actions",
    header: "Actions",
    align: "right",
    hideable: false,
    cell: (r) => (
      <div className="flex items-center justify-end">
        <RowActions items={[{ label: "View details", icon: Eye, toastLabel: `Opening event ${r.id} details...` }]} />
      </div>
    ),
  },
];

/* ----------------------------------------------------------------------------
 * Module
 * -------------------------------------------------------------------------- */

export function AuditLogsModule() {
  const { items, isLoading } = useAuditLogs();
  const events = React.useMemo(() => (items ?? []).map(toEvent), [items]);

  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [action, setAction] = React.useState("all");
  const [resource, setResource] = React.useState("all");
  const [severity, setSeverity] = React.useState("all");
  const [selected, setSelected] = React.useState<AuditEvent | null>(null);

  const filtered = React.useMemo(
    () =>
      events.filter((e) => {
        if (action !== "all" && e.action.toLowerCase() !== action.toLowerCase()) return false;
        if (resource !== "all" && e.resource.toLowerCase() !== resource.toLowerCase()) return false;
        if (severity !== "all" && e.severity.toLowerCase() !== severity.toLowerCase()) return false;
        if (debouncedSearch.trim()) {
          const q = debouncedSearch.toLowerCase();
          if (
            !e.actor.toLowerCase().includes(q) &&
            !e.summary.toLowerCase().includes(q) &&
            !e.resource.toLowerCase().includes(q)
          )
            return false;
        }
        return true;
      }),
    [events, action, resource, severity, debouncedSearch],
  );

  const criticalCount = React.useMemo(() => events.filter((e) => e.severity === "Critical").length, [events]);
  const failedLogins = React.useMemo(() => events.filter((e) => /fail/i.test(e.action)).length, [events]);
  const activeActors = React.useMemo(() => new Set(events.map((e) => e.actor)).size, [events]);

  const resetFilters = () => {
    setSearch("");
    setAction("all");
    setResource("all");
    setSeverity("all");
  };

  return (
    <ModuleScaffold>
      <PageHeader
        title="Audit Logs"
        description="Activity and change history"
        icon={<ScrollText className="h-5 w-5" />}
        breadcrumbs={[{ label: "System" }, { label: "Audit Logs" }]}
        actions={
          <>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("audit-logs")}>
              <Download className="h-4 w-4" /> Export
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Retention settings — opened")}>
              <Settings2 className="h-4 w-4" /> Retention settings
            </Button>
          </>
        }
      />

      {/* KPI row — derived from the loaded events */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Events Loaded" value={String(events.length)} icon={Activity} tone="primary" />
        <StatCard label="Active Actors" value={String(activeActors)} icon={Users} tone="info" />
        <StatCard
          label="Critical Events"
          value={String(criticalCount)}
          icon={AlertTriangle}
          tone="destructive"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">Require review</span>
            </div>
          }
        />
        <StatCard label="Failed Logins" value={String(failedLogins)} icon={Lock} tone="warning" />
      </div>

      {/* Filter bar */}
      <Card className="mt-6">
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:flex-wrap">
          <div className="relative min-w-[200px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search actor, resource or summary..."
              className="h-9 pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={action} onValueChange={setAction}>
            <SelectTrigger className="h-9 w-full lg:w-[160px]">
              <SelectValue placeholder="Action type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All actions</SelectItem>
              <SelectItem value="create">Create</SelectItem>
              <SelectItem value="update">Update</SelectItem>
              <SelectItem value="delete">Delete</SelectItem>
              <SelectItem value="login">Login</SelectItem>
              <SelectItem value="export">Export</SelectItem>
            </SelectContent>
          </Select>
          <Select value={severity} onValueChange={setSeverity}>
            <SelectTrigger className="h-9 w-full lg:w-[150px]">
              <SelectValue placeholder="Severity" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All severity</SelectItem>
              <SelectItem value="info">Info</SelectItem>
              <SelectItem value="warning">Warning</SelectItem>
              <SelectItem value="critical">Critical</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="ghost" size="sm" className="text-[13px] text-muted-foreground" onClick={resetFilters}>
            Reset
          </Button>
        </CardContent>
      </Card>

      {/* Main grid: table + right rail */}
      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[1fr_340px]">
        <Card className="min-w-0">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Event Stream</CardTitle>
              <CardDescription>
                {isLoading ? "Loading events…" : `Most recent first · ${filtered.length} events shown`}
              </CardDescription>
            </div>
            <Badge variant="secondary" dot>Live</Badge>
          </CardHeader>
          <CardContent>
            <DataTable<AuditEvent>
              columns={columns}
              data={filtered}
              getRowId={(r) => r.id}
              searchKeys={["actor", "resource", "resourceId", "ip", "summary"]}
              searchPlaceholder="Search events by actor, resource, IP..."
              pageSize={10}
              defaultSort={{ key: "timestamp", dir: "desc" }}
              onRowClick={(row) => setSelected(row)}
              emptyTitle="No audit events"
              emptyDescription="No activity has been recorded for this workspace yet, or none match your filters."
              emptyIcon={ScrollText}
              stickyFirstColumn
            />
          </CardContent>
        </Card>

        {/* Right rail — event details */}
        <div className="xl:sticky xl:top-6 xl:self-start">
          <Card>
            <CardHeader>
              <CardTitle className="text-[15px]">Event Details</CardTitle>
              <CardDescription className="text-[12px]">
                {selected ? (
                  <>
                    ID <code className="rounded bg-muted px-1 py-0.5 text-[11px]">{selected.id}</code>
                  </>
                ) : (
                  "Select an event to inspect"
                )}
              </CardDescription>
            </CardHeader>
            {selected ? (
              <CardContent className="space-y-4 pt-0">
                <div className="flex items-center gap-2">
                  <Badge variant={ACTION_TONE[selected.action] ?? "default"}>{selected.action}</Badge>
                  <Badge variant={SEVERITY_TONE[selected.severity]} dot>{selected.severity}</Badge>
                </div>

                <div className="space-y-3 text-[13px]">
                  <DetailRow label="Timestamp" value={<span className="tabular-nums">{selected.timestamp}</span>} />
                  <DetailRow
                    label="Actor"
                    value={
                      <div className="flex items-center gap-2">
                        <EmployeeAvatar name={selected.actor} size="xs" />
                        <span className="font-medium">{selected.actor}</span>
                      </div>
                    }
                  />
                  <DetailRow label="Resource" value={selected.resource} />
                  <DetailRow
                    label="Resource ID"
                    value={<code className="rounded bg-muted px-1.5 py-0.5 text-[12px]">{selected.resourceId}</code>}
                  />
                  <DetailRow label="IP Address" value={<span className="tabular-nums">{selected.ip}</span>} />
                </div>

                <div className="rounded-lg border border-border bg-muted/30 p-3">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Summary</p>
                  <p className="mt-1 text-[13px] leading-snug text-foreground">{selected.summary}</p>
                </div>
              </CardContent>
            ) : (
              <CardContent className="pt-0">
                <p className="text-[13px] text-muted-foreground">
                  Click any row in the event stream to see its full details here.
                </p>
              </CardContent>
            )}
          </Card>
        </div>
      </div>
    </ModuleScaffold>
  );
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right text-foreground">{value}</span>
    </div>
  );
}
