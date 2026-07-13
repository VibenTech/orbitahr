"use client";

import * as React from "react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Avatar } from "@/components/ui/avatar";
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
  Calendar,
  ChevronDown,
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

/* ----------------------------------------------------------------------------
 * Types & data
 * -------------------------------------------------------------------------- */

type Action = "Create" | "Update" | "Delete" | "Login" | "Export" | "Login Failed";
type Severity = "Info" | "Warning" | "Critical";

type AuditEvent = {
  id: string;
  timestamp: string; // "Apr 16, 2025 14:32:08"
  actor: string;
  action: Action;
  resource: string;
  resourceId: string;
  ip: string;
  severity: Severity;
  summary: string;
};

const EVENTS: AuditEvent[] = [
  { id: "ev1", timestamp: "Apr 16, 2025 14:32:08", actor: "Sarah Chen", action: "Login", resource: "Auth", resourceId: "session_8f2a1", ip: "10.0.42.18", severity: "Info", summary: "User signed in via SSO (Google Workspace) from Chrome on macOS." },
  { id: "ev2", timestamp: "Apr 16, 2025 14:28:51", actor: "Diego Torres", action: "Update", resource: "Employee", resourceId: "emp_2418", ip: "10.0.42.42", severity: "Info", summary: "Updated salary field for Marcus Reid — base 142,000 → 148,000 USD, effective May 1." },
  { id: "ev3", timestamp: "Apr 16, 2025 14:21:34", actor: "System", action: "Export", resource: "Payroll", resourceId: "run_2504", ip: "10.0.0.4", severity: "Warning", summary: "Payroll register exported to CSV by scheduled job — 248 records, included PII fields." },
  { id: "ev4", timestamp: "Apr 16, 2025 14:15:02", actor: "Priya Patel", action: "Create", resource: "JobPosting", resourceId: "job_8821", ip: "10.0.42.71", severity: "Info", summary: "Created new job posting: Senior Product Designer (San Francisco / Remote)." },
  { id: "ev5", timestamp: "Apr 16, 2025 14:02:18", actor: "unknown", action: "Login Failed", resource: "Auth", resourceId: "—", ip: "203.0.113.42", severity: "Critical", summary: "5 failed login attempts for account felipe.costa@orbitahr.com from unknown IP, account temporarily locked." },
  { id: "ev6", timestamp: "Apr 16, 2025 13:58:44", actor: "Marcus Reid", action: "Delete", resource: "Document", resourceId: "doc_3217", ip: "10.0.42.88", severity: "Warning", summary: "Deleted document 'Q1 Budget Draft v3.xlsx' — moved to recycle bin, retention 30 days." },
  { id: "ev7", timestamp: "Apr 16, 2025 13:51:09", actor: "Aisha Khan", action: "Update", resource: "Role", resourceId: "role_admin", ip: "10.0.42.19", severity: "Critical", summary: "Modified admin role permissions: granted 'manage_billing' scope to 3 users (Diego, Priya, Marcus)." },
  { id: "ev8", timestamp: "Apr 16, 2025 13:42:55", actor: "Tom Walsh", action: "Login", resource: "Auth", resourceId: "session_8f2a2", ip: "10.0.42.62", severity: "Info", summary: "User signed in via password + MFA (TOTP) from Safari on iOS." },
  { id: "ev9", timestamp: "Apr 16, 2025 13:38:12", actor: "Hana Yamamoto", action: "Create", resource: "LeaveRequest", resourceId: "lv_4412", ip: "10.0.42.51", severity: "Info", summary: "Submitted leave request: Annual leave May 12 – May 26 (11 working days)." },
  { id: "ev10", timestamp: "Apr 16, 2025 13:24:31", actor: "System", action: "Export", resource: "AuditLog", resourceId: "audit_q1", ip: "10.0.0.4", severity: "Warning", summary: "Q1 audit log archive generated and shipped to long-term storage bucket orbita-audit-archive." },
  { id: "ev11", timestamp: "Apr 16, 2025 13:11:08", actor: "Lila Park", action: "Update", resource: "Profile", resourceId: "usr_4421", ip: "10.0.42.77", severity: "Info", summary: "Updated personal profile: changed emergency contact and home address fields." },
  { id: "ev12", timestamp: "Apr 16, 2025 12:58:22", actor: "Omar Haddad", action: "Create", resource: "Asset", resourceId: "asset_8812", ip: "10.0.42.65", severity: "Info", summary: "Registered new asset: MacBook Pro 16\" M3 Max, serial C02XK1AAJGH7, assigned to Ravi Deshpande." },
  { id: "ev13", timestamp: "Apr 16, 2025 12:42:18", actor: "unknown", action: "Login Failed", resource: "Auth", resourceId: "—", ip: "198.51.100.7", severity: "Warning", summary: "Failed login attempt for account admin@orbitahr.com — incorrect password (attempt 2 of 5)." },
  { id: "ev14", timestamp: "Apr 16, 2025 12:31:09", actor: "Felipe Costa", action: "Update", resource: "Vendor", resourceId: "vendor_221", ip: "10.0.42.33", severity: "Info", summary: "Updated vendor record: Acme Co — renewed MSA, added DPA, expiry Dec 31 2025." },
  { id: "ev15", timestamp: "Apr 16, 2025 12:18:44", actor: "Maya Cohen", action: "Delete", resource: "BenefitPlan", resourceId: "plan_old_medical", ip: "10.0.42.41", severity: "Critical", summary: "Permanently deleted legacy medical plan record — irreversible action, 14 enrolled employees affected, rollback required." },
];

const ACTION_TONE: Record<Action, "success" | "info" | "warning" | "destructive" | "secondary" | "default"> = {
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
        <Avatar name={r.actor === "System" ? "SY" : r.actor} size="xs" />
        <span className="text-[13px] font-medium text-foreground">{r.actor}</span>
      </div>
    ),
  },
  {
    key: "action",
    header: "Action",
    sortValue: (r) => r.action,
    cell: (r) => <Badge variant={ACTION_TONE[r.action]} size="sm">{r.action}</Badge>,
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
  const [selected, setSelected] = React.useState<AuditEvent>(EVENTS[6]);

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

      {/* KPI row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Events Today" value="1,284" change={8} changeLabel="vs yesterday" icon={Activity} tone="primary" />
        <StatCard label="Users Active" value="86" change={4} changeLabel="vs yesterday" icon={Users} tone="info" />
        <StatCard label="Critical Events" value="4" icon={AlertTriangle} tone="destructive"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">Require review</span>
              <button className="font-medium text-destructive hover:underline">Triage →</button>
            </div>
          }
        />
        <StatCard label="Failed Logins" value="12" change={-3} changeLabel="vs yesterday" icon={Lock} tone="warning" />
      </div>

      {/* Filter bar */}
      <Card className="mt-6">
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:flex-wrap">
          <div className="relative min-w-[200px] flex-1">
            <Calendar className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Date range: Apr 16, 2025 — Today"
              className="h-9 cursor-pointer pl-9"
              readOnly
            />
            <ChevronDown className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          </div>
          <div className="relative min-w-[200px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Search actor..." className="h-9 pl-9" />
          </div>
          <Select defaultValue="all">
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
          <Select defaultValue="all">
            <SelectTrigger className="h-9 w-full lg:w-[160px]">
              <SelectValue placeholder="Resource" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All resources</SelectItem>
              <SelectItem value="auth">Auth</SelectItem>
              <SelectItem value="employee">Employee</SelectItem>
              <SelectItem value="payroll">Payroll</SelectItem>
              <SelectItem value="document">Document</SelectItem>
              <SelectItem value="role">Role</SelectItem>
            </SelectContent>
          </Select>
          <Select defaultValue="all">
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
          <Button variant="ghost" size="sm" className="text-[13px] text-muted-foreground" onClick={() => toast.success("Filters reset")}>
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
              <CardDescription>Most recent first · {EVENTS.length} events shown</CardDescription>
            </div>
            <Badge variant="secondary" dot>Live</Badge>
          </CardHeader>
          <CardContent>
            <DataTable<AuditEvent>
              columns={columns}
              data={EVENTS}
              getRowId={(r) => r.id}
              searchKeys={["actor", "resource", "resourceId", "ip", "summary"]}
              searchPlaceholder="Search events by actor, resource, IP..."
              pageSize={10}
              defaultSort={{ key: "timestamp", dir: "desc" }}
              onRowClick={(row) => setSelected(row)}
              bulkActions={[
                { label: "Export", onClick: () => quickExport("audit-logs") },
                { label: "Flag", onClick: (sel) => toast.success(`Flagged ${sel.length} events`), variant: "destructive" },
              ]}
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
                ID <code className="rounded bg-muted px-1 py-0.5 text-[11px]">{selected.id}</code>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 pt-0">
              <div className="flex items-center gap-2">
                <Badge variant={ACTION_TONE[selected.action]}>{selected.action}</Badge>
                <Badge variant={SEVERITY_TONE[selected.severity]} dot>{selected.severity}</Badge>
              </div>

              <div className="space-y-3 text-[13px]">
                <DetailRow label="Timestamp" value={<span className="tabular-nums">{selected.timestamp}</span>} />
                <DetailRow
                  label="Actor"
                  value={
                    <div className="flex items-center gap-2">
                      <Avatar name={selected.actor} size="xs" />
                      <span className="font-medium">{selected.actor}</span>
                    </div>
                  }
                />
                <DetailRow label="Resource" value={selected.resource} />
                <DetailRow
                  label="Resource ID"
                  value={
                    <code className="rounded bg-muted px-1.5 py-0.5 text-[12px]">{selected.resourceId}</code>
                  }
                />
                <DetailRow label="IP Address" value={<span className="tabular-nums">{selected.ip}</span>} />
              </div>

              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Summary</p>
                <p className="mt-1 text-[13px] leading-snug text-foreground">{selected.summary}</p>
              </div>

              <div className="flex flex-col gap-2">
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Opening full record")}>
                  <Eye className="h-3.5 w-3.5" /> View full record
                </Button>
                <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => toast.success("Event JSON copied")}>
                  <Clipboard className="h-3.5 w-3.5" /> Copy event JSON
                </Button>
                <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground" onClick={() => toast.success("Viewing related events")}>
                  View related events <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </CardContent>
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
