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
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  CalendarDays,
  CalendarPlus,
  BookOpen,
  Scale,
  CheckCircle2,
  XCircle,
  Clock,
  CalendarRange,
  Plus,
  ChevronRight,
  Plane,
  HeartPulse,
  Baby,
  Coffee,
  Download,
  Globe2,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { openConfirm } from "@/lib/orbita/modal-store";
import { EntityRowActions } from "@/components/shared/row-actions";
import { performBulkDelete, performStatusChange } from "@/services/crud-dispatcher";
import { toast } from "sonner";
import { useLeave } from "@/hooks/use-entities";
import type { LeaveRequest, LeaveType } from "@/types";

/* ------------------------------------------------------------------ */
/*  Display helpers                                                     */
/* ------------------------------------------------------------------ */

const TYPE_TONE: Record<LeaveType, "default" | "destructive" | "warning" | "info" | "success" | "secondary"> = {
  annual: "default",
  sick: "destructive",
  unpaid: "warning",
  maternity: "info",
  paternity: "success",
  bereavement: "secondary",
};

const TYPE_ICON: Record<LeaveType, LucideIcon> = {
  annual: Plane,
  sick: HeartPulse,
  unpaid: Coffee,
  maternity: Baby,
  paternity: Baby,
  bereavement: HeartPulse,
};

const STATUS_TONE: Record<string, "success" | "warning" | "destructive" | "info"> = {
  pending: "warning",
  approved: "success",
  rejected: "destructive",
  cancelled: "info",
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch {
    return iso;
  }
};

type Balance = {
  id: string;
  name: string;
  department: string;
  annual: number;
  sick: number;
  carryover: number;
  used: number;
};

const BALANCES: Balance[] = [
  { id: "b1", name: "Alex Morgan", department: "Engineering", annual: 25, sick: 10, carryover: 4, used: 6 },
  { id: "b2", name: "Sarah Chen", department: "Engineering", annual: 25, sick: 10, carryover: 0, used: 4 },
  { id: "b3", name: "Diego Torres", department: "Engineering", annual: 22, sick: 10, carryover: 2, used: 8 },
  { id: "b4", name: "Marcus Reid", department: "Engineering", annual: 20, sick: 10, carryover: 0, used: 1 },
  { id: "b5", name: "Priya Patel", department: "Sales", annual: 25, sick: 10, carryover: 5, used: 12 },
  { id: "b6", name: "Aisha Khan", department: "Sales", annual: 22, sick: 10, carryover: 0, used: 4 },
  { id: "b7", name: "Tom Walsh", department: "Sales", annual: 22, sick: 10, carryover: 3, used: 7 },
  { id: "b8", name: "Hana Yamamoto", department: "Design", annual: 25, sick: 10, carryover: 6, used: 5 },
  { id: "b9", name: "Lila Park", department: "Design", annual: 22, sick: 10, carryover: 0, used: 11 },
  { id: "b10", name: "Omar Haddad", department: "Operations", annual: 25, sick: 10, carryover: 4, used: 9 },
  { id: "b11", name: "Elena Rossi", department: "Operations", annual: 22, sick: 10, carryover: 2, used: 14 },
  { id: "b12", name: "Noah Bennett", department: "People", annual: 25, sick: 10, carryover: 0, used: 3 },
  { id: "b13", name: "Felipe Costa", department: "Finance", annual: 25, sick: 10, carryover: 8, used: 6 },
  { id: "b14", name: "Maya Cohen", department: "Finance", annual: 20, sick: 10, carryover: 0, used: 2 },
  { id: "b15", name: "Ravi Deshpande", department: "Engineering", annual: 25, sick: 10, carryover: 3, used: 5 },
];

type Policy = {
  id: string;
  name: string;
  accrual: string;
  carryover: string;
  waiting: string;
  applies: string;
  tone: "default" | "destructive" | "warning" | "info" | "success" | "emerald" | "secondary";
  icon: LucideIcon;
  description: string;
};

const POLICIES: Policy[] = [
  { id: "p1", name: "Annual Leave", accrual: "2.08 days / month", carryover: "Up to 5 days", waiting: "Available from day 1", applies: "All full-time staff", tone: "default", icon: Plane, description: "Paid vacation accrual with year-end true-up. Pre-approval required 7+ days in advance." },
  { id: "p2", name: "Sick Leave", accrual: "1 day / month", carryover: "Up to 30 days lifetime", waiting: "Available from day 1", applies: "All staff", tone: "destructive", icon: HeartPulse, description: "Doctor's note required for 3+ consecutive days. Paid at 100% of base salary." },
  { id: "p3", name: "Unpaid Leave", accrual: "On request", carryover: "N/A", waiting: "After 6 months tenure", applies: "All staff", tone: "warning", icon: Coffee, description: "Subject to manager approval and team coverage. Benefits continue to accrue." },
  { id: "p4", name: "Maternity Leave", accrual: "16 weeks paid", carryover: "N/A", waiting: "After 12 months tenure", applies: "Primary caregivers", tone: "info", icon: Baby, description: "16 weeks fully paid. Phased return option available in weeks 17–20." },
  { id: "p5", name: "Paternity Leave", accrual: "4 weeks paid", carryover: "N/A", waiting: "Available from day 1", applies: "Non-primary caregivers", tone: "success", icon: Baby, description: "4 consecutive weeks within 12 months of birth or adoption." },
  { id: "p6", name: "Bereavement", accrual: "Up to 5 days / event", carryover: "N/A", waiting: "Available from day 1", applies: "All staff", tone: "secondary", icon: HeartPulse, description: "5 days for immediate family, 3 days for extended. Manager-notified, no approval required." },
  { id: "p7", name: "Sabbatical", accrual: "After 5y tenure", carryover: "N/A", waiting: "5 years tenure", applies: "Tenured staff", tone: "emerald", icon: Globe2, description: "Up to 8 weeks paid sabbatical. Limited to 2 employees per quarter." },
];

type Holiday = {
  id: string;
  name: string;
  date: string;
  day: string;
  regions: string[];
  type: "Public" | "Company" | "Regional";
};

const HOLIDAYS: Holiday[] = [
  { id: "h1", name: "Memorial Day", date: "May 26", day: "Monday", regions: ["United States"], type: "Public" },
  { id: "h2", name: "Spring Bank Holiday", date: "May 26", day: "Monday", regions: ["United Kingdom"], type: "Public" },
  { id: "h3", name: "Juneteenth", date: "Jun 19", day: "Thursday", regions: ["United States"], type: "Public" },
  { id: "h4", name: "Independence Day", date: "Jul 4", day: "Friday", regions: ["United States"], type: "Public" },
  { id: "h5", name: "Summer Bank Holiday", date: "Aug 25", day: "Monday", regions: ["United Kingdom"], type: "Public" },
  { id: "h6", name: "Orbita Summer Day", date: "Aug 15", day: "Friday", regions: ["Global"], type: "Company" },
  { id: "h7", name: "Labor Day", date: "Sep 1", day: "Monday", regions: ["United States"], type: "Public" },
  { id: "h8", name: "Autumn Equinox Day", date: "Sep 23", day: "Tuesday", regions: ["Japan"], type: "Public" },
  { id: "h9", name: "Thanksgiving", date: "Nov 27", day: "Thursday", regions: ["United States"], type: "Public" },
  { id: "h10", name: "Christmas Day", date: "Dec 25", day: "Thursday", regions: ["Global"], type: "Company" },
  { id: "h11", name: "Boxing Day", date: "Dec 26", day: "Friday", regions: ["United Kingdom"], type: "Public" },
  { id: "h12", name: "New Year's Day", date: "Jan 1", day: "Thursday", regions: ["Global"], type: "Company" },
];

const MY_LEAVE = [
  { id: "m1", type: "annual" as LeaveType, start: "Mar 12", end: "Mar 14", days: 3, status: "approved" as string, approver: "Jordan Ellis", reason: "Ski trip — Tahoe" },
  { id: "m2", type: "sick" as LeaveType, start: "Feb 04", end: "Feb 05", days: 2, status: "approved" as string, approver: "Jordan Ellis", reason: "Flu" },
  { id: "m3", type: "annual" as LeaveType, start: "May 22", end: "May 26", days: 5, status: "pending" as string, approver: "Jordan Ellis", reason: "Family wedding — Italy" },
  { id: "m4", type: "annual" as LeaveType, start: "Dec 22", end: "Jan 02", days: 9, status: "approved" as string, approver: "Jordan Ellis", reason: "Winter break" },
];

export function LeaveModule() {
  // ─── TanStack Query data ────────────────────────────────────
  const { items: leaveRequests, isLoading } = useLeave();

  // ─── KPI stats (computed from live data) ─────────────────────
  const pendingCount = leaveRequests.filter((r) => r.status === "pending").length;
  const approvedCount = leaveRequests.filter((r) => r.status === "approved").length;
  const rejectedCount = leaveRequests.filter((r) => r.status === "rejected").length;

  return (
    <ModuleScaffold>
      <PageHeader
        title="Leave Management"
        description="Requests, balances & policies"
        icon={<CalendarDays className="h-5 w-5" />}
        breadcrumbs={[{ label: "Time" }, { label: "Leave" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Leave balances opened")}>
              <Scale className="h-4 w-4" /> Balances
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Leave policies opened")}>
              <BookOpen className="h-4 w-4" /> Policies
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-leave")}>
              <CalendarPlus className="h-4 w-4" /> New request
            </Button>
          </React.Fragment>
        }
      />

      {/* KPI row — computed from live data */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Pending"
          value={pendingCount}
          change={4}
          changeLabel="vs last week"
          icon={Clock}
          tone="warning"
          trend={[6, 7, 8, 9, 10, 11, 12]}
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">{pendingCount} awaiting review</span>
              <button className="font-medium text-primary hover:underline">Review →</button>
            </div>
          }
        />
        <StatCard
          label="Approved (mo)"
          value={approvedCount}
          change={-6}
          changeLabel="vs last month"
          icon={CheckCircle2}
          tone="success"
          trend={[40, 38, 36, 35, 34, 34, 34]}
        />
        <StatCard
          label="On Leave Today"
          value={approvedCount}
          icon={Plane}
          tone="info"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">Approved requests</span>
              <button className="font-medium text-primary hover:underline">View →</button>
            </div>
          }
        />
        <StatCard
          label="Balance Avg"
          value="14.2d"
          change={1.4}
          changeLabel="days / employee"
          icon={CalendarRange}
          tone="primary"
          trend={[12.8, 13.1, 13.4, 13.7, 13.9, 14.1, 14.2]}
        />
      </div>

      <Tabs defaultValue="requests" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="requests"><CalendarDays className="h-3.5 w-3.5" /> Requests</TabsTrigger>
          <TabsTrigger value="mine"><Clock className="h-3.5 w-3.5" /> My Leave</TabsTrigger>
          <TabsTrigger value="balances"><Scale className="h-3.5 w-3.5" /> Balances</TabsTrigger>
          <TabsTrigger value="policies"><BookOpen className="h-3.5 w-3.5" /> Policies</TabsTrigger>
          <TabsTrigger value="holidays"><Sun className="h-3.5 w-3.5" /> Holidays</TabsTrigger>
        </TabsList>

        {/* REQUESTS */}
        <TabsContent value="requests" className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Leave Requests</CardTitle>
                <CardDescription>Pending rows highlighted · bulk approve or reject</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="warning" dot>{pendingCount} pending</Badge>
                <Badge variant="success" dot>{approvedCount} approved</Badge>
                <Badge variant="destructive" dot>{rejectedCount} rejected</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <RequestsTable items={leaveRequests} isLoading={isLoading} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* MY LEAVE */}
        <TabsContent value="mine" className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <CardTitle>My Leave History</CardTitle>
                  <CardDescription>Alex Morgan · current & upcoming</CardDescription>
                </div>
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openActionById("create-leave")}>
                  <CalendarPlus className="h-4 w-4" /> New request
                </Button>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                {MY_LEAVE.map((l) => {
                  const Icon = TYPE_ICON[l.type];
                  const tone = TYPE_TONE[l.type];
                  const sTone = l.status === "approved" ? "success" : l.status === "pending" ? "warning" : "destructive";
                  return (
                    <div key={l.id} className="flex items-center gap-4 rounded-xl border border-border p-4 transition-colors hover:bg-muted/30">
                      <div className={cn(
                        "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1",
                        tone === "default" && "bg-primary/10 text-primary ring-primary/15",
                        tone === "destructive" && "bg-destructive/10 text-destructive ring-destructive/20",
                        tone === "warning" && "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
                        tone === "info" && "bg-info/10 text-info ring-info/20",
                        tone === "success" && "bg-success/10 text-success ring-success/20",
                        tone === "secondary" && "bg-secondary text-foreground ring-border",
                      )}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-[13px] font-semibold text-foreground">{capitalize(l.type)} leave</p>
                          <Badge variant={tone} size="sm">{capitalize(l.type)}</Badge>
                        </div>
                        <p className="mt-0.5 text-[12px] text-muted-foreground">{l.start} → {l.end} · {l.days} day{l.days > 1 ? "s" : ""}</p>
                        <p className="mt-0.5 text-[12px] text-muted-foreground">Reason: {l.reason}</p>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <Badge variant={sTone} dot size="sm">{capitalize(l.status)}</Badge>
                        <span className="text-[11px] text-muted-foreground">via {l.approver}</span>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>My Balance</CardTitle>
                <CardDescription>Accrued as of Apr 14</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 pt-0">
                {[
                  { label: "Annual leave", total: 25, used: 9, color: "oklch(0.55 0.18 255)" },
                  { label: "Sick leave", total: 10, used: 2, color: "oklch(0.58 0.21 27)" },
                  { label: "Carryover", total: 5, used: 3, color: "oklch(0.74 0.16 75)" },
                ].map((b) => {
                  const remaining = b.total - b.used;
                  const pct = (b.used / b.total) * 100;
                  return (
                    <div key={b.label}>
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="text-muted-foreground">{b.label}</span>
                        <span className="font-medium tabular-nums text-foreground">{remaining}<span className="text-muted-foreground"> / {b.total}d</span></span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: b.color }} />
                      </div>
                    </div>
                  );
                })}
                <div className="mt-2 rounded-lg border border-border bg-muted/30 p-3">
                  <p className="text-[12px] text-muted-foreground">Next accrual</p>
                  <p className="text-[13px] font-medium text-foreground">+2.08 days on May 1</p>
                </div>
                <Button variant="gradient" size="sm" className="w-full gap-1.5" onClick={() => openActionById("create-leave")}>
                  <CalendarPlus className="h-4 w-4" /> Request leave
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* BALANCES */}
        <TabsContent value="balances" className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Leave Balances</CardTitle>
                <CardDescription>All employees · annual / sick / carryover / used / remaining</CardDescription>
              </div>
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("leave-balances")}>
                <Download className="h-4 w-4" /> Export
              </Button>
            </CardHeader>
            <CardContent>
              <BalancesTable />
            </CardContent>
          </Card>
        </TabsContent>

        {/* POLICIES */}
        <TabsContent value="policies" className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {POLICIES.map((p) => {
              const Icon = p.icon;
              return (
                <Card key={p.id} className="flex flex-col p-5">
                  <div className="flex items-start gap-3">
                    <div className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1",
                      p.tone === "default" && "bg-primary/10 text-primary ring-primary/15",
                      p.tone === "destructive" && "bg-destructive/10 text-destructive ring-destructive/20",
                      p.tone === "warning" && "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
                      p.tone === "info" && "bg-info/10 text-info ring-info/20",
                      p.tone === "success" && "bg-success/10 text-success ring-success/20",
                      p.tone === "emerald" && "bg-accent text-accent-foreground ring-accent/30",
                      p.tone === "secondary" && "bg-secondary text-foreground ring-border",
                    )}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-semibold text-foreground">{p.name}</p>
                      <Badge variant={p.tone === "emerald" ? "emerald" : p.tone} size="sm" className="mt-1">{p.applies}</Badge>
                    </div>
                  </div>
                  <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">{p.description}</p>
                  <div className="mt-4 space-y-2 border-t border-border pt-3">
                    <Row label="Accrual rate" value={p.accrual} />
                    <Row label="Carryover limit" value={p.carryover} />
                    <Row label="Waiting period" value={p.waiting} />
                  </div>
                  <Button variant="outline" size="sm" className="mt-4 w-full gap-1.5" onClick={() => toast.success("Policy editor opened")}>
                    Edit policy <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {/* HOLIDAYS */}
        <TabsContent value="holidays" className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Public & Company Holidays</CardTitle>
                <CardDescription>Regional calendars · next 12 months</CardDescription>
              </div>
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Add holiday opened")}>
                <Plus className="h-4 w-4" /> Add holiday
              </Button>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="overflow-hidden rounded-xl border border-border">
                <div className="grid grid-cols-[minmax(140px,1fr)_120px_120px_minmax(160px,1fr)_100px] gap-4 border-b border-border bg-muted/40 px-5 py-3 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <span>Holiday</span>
                  <span>Date</span>
                  <span>Day</span>
                  <span>Regions</span>
                  <span className="text-right">Type</span>
                </div>
                <div className="divide-y divide-border">
                  {HOLIDAYS.map((h) => (
                    <div key={h.id} className="grid grid-cols-[minmax(140px,1fr)_120px_120px_minmax(160px,1fr)_100px] items-center gap-4 px-5 py-3 transition-colors hover:bg-muted/30">
                      <div className="flex items-center gap-2">
                        <Sun className="h-4 w-4 text-amber-500" />
                        <span className="text-[13px] font-medium text-foreground">{h.name}</span>
                      </div>
                      <span className="text-[13px] tabular-nums text-muted-foreground">{h.date}</span>
                      <span className="text-[13px] text-muted-foreground">{h.day}</span>
                      <div className="flex flex-wrap gap-1">
                        {h.regions.map((r) => (
                          <Badge key={r} variant="outline" size="sm">{r}</Badge>
                        ))}
                      </div>
                      <div className="text-right">
                        <Badge
                          variant={h.type === "Company" ? "default" : h.type === "Regional" ? "info" : "secondary"}
                          size="sm"
                        >
                          {h.type}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-[12px]">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium text-foreground">{value}</span>
    </div>
  );
}

function RequestsTable({ items, isLoading }: { items: LeaveRequest[]; isLoading: boolean }) {
  const columns: Column<LeaveRequest>[] = [
    {
      key: "employeeName",
      header: "Employee",
      width: "min-w-[220px]",
      sortValue: (r) => r.employeeName,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.employeeName} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.employeeName}</p>
            <p className="truncate text-[12px] text-muted-foreground">{r.reason}</p>
          </div>
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      width: "w-[130px]",
      sortValue: (r) => r.type,
      cell: (r) => {
        const Icon = TYPE_ICON[r.type as LeaveType] ?? Plane;
        return (
          <Badge variant={TYPE_TONE[r.type as LeaveType] ?? "secondary"} size="sm">
            <Icon className="h-3 w-3" />
            {capitalize(r.type ?? "leave")}
          </Badge>
        );
      },
    },
    {
      key: "leaveTypeId",
      header: "Leave Type ID",
      width: "w-[140px]",
      sortValue: (r) => r.leaveTypeId ?? "",
      cell: (r) => {
        const label =
          r.leaveTypeId === "lt1" ? "Annual Leave"
          : r.leaveTypeId === "lt2" ? "Sick Leave"
          : r.leaveTypeId === "lt3" ? "Unpaid Leave"
          : r.leaveTypeId ?? "—";
        return (
          <Badge variant="secondary" size="sm">{label}</Badge>
        );
      },
    },
    {
      key: "unit",
      header: "Unit",
      width: "w-[90px]",
      sortValue: (r) => r.unit ?? "DAY",
      cell: (r) => (
        <span className="text-[12px] font-medium tabular-nums text-muted-foreground">{r.unit ?? "DAY"}</span>
      ),
    },
    {
      key: "dayPortion",
      header: "Portion",
      width: "w-[90px]",
      align: "right",
      sortValue: (r) => r.dayPortion ?? 1,
      cell: (r) => {
        const p = r.dayPortion ?? 1;
        return (
          <span className={cn("tabular-nums text-[12px]", p < 1 ? "text-warning font-medium" : "text-muted-foreground")}>
            {p.toFixed(2)}
          </span>
        );
      },
    },
    {
      key: "startDate",
      header: "Dates",
      width: "min-w-[160px]",
      sortValue: (r) => r.startDate,
      cell: (r) => (
        <span className="text-[13px] tabular-nums text-foreground">{fmtDate(r.startDate)} → {fmtDate(r.endDate)}</span>
      ),
    },
    {
      key: "days",
      header: "Days",
      width: "w-[80px]",
      align: "right",
      sortValue: (r) => r.days,
      cell: (r) => <span className="text-[13px] font-semibold tabular-nums text-foreground">{r.days}{r.halfDay ? "½" : ""}</span>,
    },
    {
      key: "status",
      header: "Status",
      width: "w-[120px]",
      sortValue: (r) => r.status,
      cell: (r) => <Badge variant={STATUS_TONE[r.status] ?? "secondary"} dot size="sm">{capitalize(r.status)}</Badge>,
    },
    {
      key: "approvals",
      header: "Approvals",
      width: "w-[170px]",
      sortValue: (r) => (r.managerApprovedBy ? "1" : "0") + (r.hrApprovedBy ? "1" : "0"),
      cell: (r) => (
        <div className="flex items-center gap-1.5">
          <Badge variant={r.managerApprovedBy ? "success" : "secondary"} size="sm" dot={!!r.managerApprovedBy}>
            Mgr {r.managerApprovedBy ? "✓" : "·"}
          </Badge>
          <Badge variant={r.hrApprovedBy ? "success" : "secondary"} size="sm" dot={!!r.hrApprovedBy}>
            HR {r.hrApprovedBy ? "✓" : "·"}
          </Badge>
        </div>
      ),
    },
    {
      key: "approver",
      header: "Approver",
      width: "w-[160px]",
      sortValue: (r) => r.approver,
      cell: (r) => (
        <div className="flex items-center gap-2">
          <Avatar name={r.approver} size="xs" />
          <span className="text-[13px] text-foreground">{r.approver}</span>
        </div>
      ),
    },
    {
      key: "appliedDate",
      header: "Applied",
      width: "w-[100px]",
      sortValue: (r) => r.appliedDate,
      cell: (r) => <span className="text-[13px] tabular-nums text-muted-foreground">{fmtDate(r.appliedDate)}</span>,
    },
    {
      key: "actions",
      header: "",
      width: "w-[120px]",
      align: "right",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          {r.status === "pending" && (
            <>
              <Button
                size="icon-sm"
                variant="outline"
                className="text-success hover:bg-success/10 hover:text-success"
                onClick={() => performStatusChange("leave", r.id, "approved").then(() => toast.success("Approved ✓"))}
                title="Approve"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="icon-sm"
                variant="outline"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() =>
                  openConfirm({
                    title: "Reject this leave request?",
                    description: `${r.employeeName} will be notified that their ${r.type} leave was rejected.`,
                    tone: "destructive",
                    confirmLabel: "Reject",
                    onConfirm: () => performStatusChange("leave", r.id, "rejected"),
                  })
                }
                title="Reject"
              >
                <XCircle className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
          <EntityRowActions
            entity="leave"
            id={r.id}
            name={`${r.employeeName} ${r.type} leave`}
            editActionId="create-leave"
            approveStatus="approved"
            rejectStatus="rejected"
          />
        </div>
      ),
    },
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={CalendarDays}
        title="No leave requests"
        description="When employees submit leave requests, they'll appear here for approval."
        primaryLabel="New request"
        primaryAction={() => openActionById("create-leave")}
      />
    );
  }

  return (
    <DataTable
      columns={columns}
      data={items}
      getRowId={(r) => r.id}
      searchKeys={["employeeName", "type", "status", "approver", "reason", "leaveTypeId", "unit"]}
      searchPlaceholder="Search requests..."
      defaultSort={{ key: "appliedDate", dir: "desc" }}
      pageSize={10}
      bulkActions={[
        {
          label: "Approve",
          icon: CheckCircle2,
          onClick: async (sel) => {
            await Promise.all(sel.map((r) => performStatusChange("leave", r.id, "approved")));
            toast.success(`${sel.length} approved`);
          },
        },
        {
          label: "Reject",
          icon: XCircle,
          variant: "destructive",
          onClick: (sel) =>
            openConfirm({
              title: `Reject ${sel.length} leave request${sel.length > 1 ? "s" : ""}?`,
              description: "Employees will be notified.",
              tone: "destructive",
              confirmLabel: "Reject",
              onConfirm: async () => {
                await Promise.all(sel.map((r) => performStatusChange("leave", r.id, "rejected")));
                toast.success("Rejected");
              },
            }),
        },
        { label: "Export", icon: Download, onClick: () => quickExport("leave-requests"), variant: "outline" },
        {
          label: "Delete",
          variant: "destructive",
          onClick: async (sel) => {
            await performBulkDelete("leave", sel.map((r) => r.id));
          },
        },
      ]}
    />
  );
}

function BalancesTable() {
  const columns: Column<Balance>[] = [
    {
      key: "name",
      header: "Employee",
      width: "min-w-[220px]",
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.name}</p>
            <p className="truncate text-[12px] text-muted-foreground">{r.department}</p>
          </div>
        </div>
      ),
    },
    {
      key: "annual",
      header: "Annual",
      width: "w-[100px]",
      align: "right",
      sortValue: (r) => r.annual,
      cell: (r) => <span className="text-[13px] tabular-nums text-foreground">{r.annual}d</span>,
    },
    {
      key: "sick",
      header: "Sick",
      width: "w-[100px]",
      align: "right",
      sortValue: (r) => r.sick,
      cell: (r) => <span className="text-[13px] tabular-nums text-foreground">{r.sick}d</span>,
    },
    {
      key: "carryover",
      header: "Carryover",
      width: "w-[110px]",
      align: "right",
      sortValue: (r) => r.carryover,
      cell: (r) => <span className="text-[13px] tabular-nums text-muted-foreground">+{r.carryover}d</span>,
    },
    {
      key: "used",
      header: "Used",
      width: "w-[100px]",
      align: "right",
      sortValue: (r) => r.used,
      cell: (r) => <span className="text-[13px] tabular-nums text-warning font-medium">{r.used}d</span>,
    },
    {
      key: "remaining",
      header: "Remaining",
      width: "min-w-[180px]",
      align: "right",
      sortValue: (r) => r.annual + r.carryover - r.used,
      cell: (r) => {
        const total = r.annual + r.carryover;
        const remaining = total - r.used;
        const pct = total > 0 ? (remaining / total) * 100 : 0;
        const low = pct < 25;
        return (
          <div className="flex flex-col items-end gap-1">
            <span className={cn("text-[13px] font-semibold tabular-nums", low ? "text-destructive" : "text-success")}>
              {remaining}d
            </span>
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
              <div
                className={cn("h-full rounded-full", low ? "bg-destructive" : "bg-success")}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      },
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={BALANCES}
      getRowId={(r) => r.id}
      searchKeys={["name", "department"]}
      searchPlaceholder="Search employees..."
      defaultSort={{ key: "name", dir: "asc" }}
      pageSize={10}
    />
  );
}
