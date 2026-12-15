"use client";

import * as React from "react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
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
  Plane,
  HeartPulse,
  Baby,
  Coffee,
  Download,
  Sun,
  Pencil,
  Trash2,
  Globe,
  Building2,
  Tag,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { openActionById, openEditSheet, quickExport } from "@/lib/orbita/action-registry";
import { openConfirm } from "@/lib/orbita/modal-store";
import { EntityRowActions } from "@/components/shared/row-actions";
import { performBulkDelete, performDelete } from "@/services/crud-dispatcher";
import { changeStatus } from "@/lib/orbita/change-status";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { leaveApi } from "@/lib/api/leave";
import { useLeave, useLeaveTypes, useLeavePolicies, useEmployeeLeaveBalances, usePublicHolidays } from "@/hooks/use-entities";
import { useAuthStore } from "@/lib/stores/auth-store";
import { useCanDecide } from "@/hooks/use-can-decide";
import { useCan, useCanExport } from "@/hooks/use-permission";
import type { LeaveRequest, LeaveType, LeavePolicy, EmployeeLeaveBalance, PublicHoliday } from "@/types";

/* ------------------------------------------------------------------ */
/*  Display helpers                                                     */
/* ------------------------------------------------------------------ */

const TYPE_ICON_BY_CODE: Record<string, LucideIcon> = {
  annual: Plane,
  sick: HeartPulse,
  unpaid: Coffee,
  maternity: Baby,
  paternity: Baby,
};

function typeIcon(code: string): LucideIcon {
  return TYPE_ICON_BY_CODE[code.toLowerCase()] ?? CalendarDays;
}

const COLOR_TONE: Record<string, "default" | "destructive" | "warning" | "info" | "success" | "secondary"> = {
  blue: "default",
  red: "destructive",
  amber: "warning",
  orange: "warning",
  purple: "info",
  green: "success",
  teal: "success",
  gray: "secondary",
};

function colorTone(color: string): "default" | "destructive" | "warning" | "info" | "success" | "secondary" {
  return COLOR_TONE[color.toLowerCase()] ?? "secondary";
}

const STATUS_TONE: Record<string, "success" | "warning" | "destructive" | "info"> = {
  pending: "warning",
  pending_manager: "warning",
  pending_hr: "info",
  approved: "success",
  rejected: "destructive",
  cancelled: "info",
};

const STATUS_LABEL: Record<string, string> = {
  pending: "Pending",
  pending_manager: "Awaiting Manager",
  pending_hr: "Awaiting HR",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

const capitalize = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const statusLabel = (s: string) => STATUS_LABEL[s] ?? capitalize(s);

/** Mirrors the backend's stage gating in leaveService.ts: 'team'/'department' clears the manager stage only, 'all' (HR/Admin) can act at either stage. */
function canActOnLeaveRow(status: string, scope: string | null | undefined): boolean {
  if (status === "pending_manager") return scope === "team" || scope === "department" || scope === "all";
  if (status === "pending_hr") return scope === "all";
  return false;
}

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch {
    return iso;
  }
};

/** Own leave can be withdrawn while it waits for a decision, or once approved until the day it starts. */
function canWithdraw(l: LeaveRequest): boolean {
  if (l.status.startsWith("pending")) return true;
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  return l.status === "approved" && l.startDate.slice(0, 10) > today;
}

export function LeaveModule() {
  const queryClient = useQueryClient();
  const handleWithdraw = (l: LeaveRequest) =>
    openConfirm({
      title: "Withdraw this leave request?",
      description: `${l.type}, ${fmtDate(l.startDate)} → ${fmtDate(l.endDate)}.${l.status === "approved" ? " The days go back to your balance." : ""}`,
      tone: "destructive",
      confirmLabel: "Withdraw",
      onConfirm: async () => {
        try {
          await leaveApi.cancel(l.id);
          toast.success("Leave withdrawn");
        } catch (e) {
          toast.error(e instanceof Error ? e.message : "Couldn't withdraw this leave");
        } finally {
          queryClient.invalidateQueries({ queryKey: ["leave"] });
          queryClient.invalidateQueries({ queryKey: ["employeeLeaveBalances"] });
        }
      },
    });
  const canExport = useCanExport("leave");
  const user = useAuthStore((s) => s.user);
  const employeeId = user?.employeeId ?? undefined;

  const [tab, setTab] = React.useState("requests");
  // Leave types, policies and holidays are workspace master data — the API gates
  // all three on `settings:edit`, not on `leave:*`. Gate the buttons on what the
  // backend actually enforces so nothing visible here can 403.
  const canManageMasterData = useCan("settings", "edit");

  // ─── TanStack Query data ────────────────────────────────────
  const { items: leaveRequests, isLoading, error: leaveError, refetch: refetchLeave } = useLeave();
  const { items: leaveTypes } = useLeaveTypes();
  const { items: leavePolicies, isLoading: policiesLoading } = useLeavePolicies();
  const { items: balances } = useEmployeeLeaveBalances();
  const { items: holidays, isLoading: holidaysLoading } = usePublicHolidays();
  const { items: myLeave } = useLeave(employeeId ? { employeeId } : undefined);
  const myBalances = React.useMemo(
    () => (balances as EmployeeLeaveBalance[]).filter((b) => b.employeeId === employeeId),
    [balances, employeeId],
  );

  // ─── KPI stats (computed from live data) ─────────────────────
  const pendingCount = leaveRequests.filter((r) => r.status === "pending" || r.status === "pending_manager" || r.status === "pending_hr").length;
  const approvedCount = leaveRequests.filter((r) => r.status === "approved").length;
  const rejectedCount = leaveRequests.filter((r) => r.status === "rejected").length;
  const balanceAvg =
    balances.length > 0
      ? (balances as EmployeeLeaveBalance[]).reduce((s, b) => s + b.remaining, 0) / balances.length
      : 0;

  return (
    <ModuleScaffold>
      <PageHeader
        title="Leave Management"
        description="Requests, balances & policies"
        icon={<CalendarDays className="h-5 w-5" />}
        breadcrumbs={[{ label: "Time" }, { label: "Leave" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setTab("balances")}>
              <Scale className="h-4 w-4" /> Balances
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setTab("policies")}>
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
          icon={Clock}
          tone="warning"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">{pendingCount} awaiting review</span>
            </div>
          }
        />
        <StatCard label="Approved" value={approvedCount} icon={CheckCircle2} tone="success" />
        <StatCard label="Rejected" value={rejectedCount} icon={XCircle} tone="destructive" />
        <StatCard
          label="Balance Avg"
          value={`${balanceAvg.toFixed(1)}d`}
          changeLabel="per employee"
          icon={CalendarRange}
          tone="primary"
        />
      </div>

      <Tabs value={tab} onValueChange={setTab} className="mt-6">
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
            <CardHeader className="flex-row items-center justify-between max-sm:flex-wrap max-sm:gap-y-3">
              <div>
                <CardTitle>Leave Requests</CardTitle>
                <CardDescription>Requests and their decisions</CardDescription>
              </div>
              <div className="flex max-sm:flex-wrap items-center gap-2">
                <Badge variant="warning" dot>{pendingCount} pending</Badge>
                <Badge variant="success" dot>{approvedCount} approved</Badge>
                <Badge variant="destructive" dot>{rejectedCount} rejected</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <RequestsTable items={leaveRequests} isLoading={isLoading} isError={!!leaveError} onRetry={refetchLeave} />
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
                  <CardDescription>{user?.firstName ? `${user.firstName} ${user.lastName ?? ""}`.trim() : "You"} · current & upcoming</CardDescription>
                </div>
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openActionById("create-leave")}>
                  <CalendarPlus className="h-4 w-4" /> New request
                </Button>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                {myLeave.length === 0 ? (
                  <EmptyState icon={CalendarDays} title="No leave history" description="Requests you submit will appear here." />
                ) : (
                  myLeave.map((l) => {
                    const Icon = typeIcon(l.type);
                    const tone = STATUS_TONE[l.status] ?? "secondary";
                    return (
                      <div key={l.id} className="flex items-center gap-4 rounded-xl border border-border p-4 transition-colors hover:bg-muted/30">
                        <div
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1"
                          style={{ background: "var(--muted)" }}
                        >
                          <Icon className="h-5 w-5 text-foreground" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="text-[13px] font-semibold text-foreground">{l.type}</p>
                          </div>
                          <p className="mt-0.5 text-[12px] text-muted-foreground">{fmtDate(l.startDate)} → {fmtDate(l.endDate)} · {l.days} day{l.days > 1 ? "s" : ""}</p>
                          {l.reason && <p className="mt-0.5 text-[12px] text-muted-foreground">Reason: {l.reason}</p>}
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-2">
                          <Badge variant={tone} dot size="sm">{statusLabel(l.status)}</Badge>
                          {canWithdraw(l) && (
                            <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => handleWithdraw(l)}>
                              Withdraw
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>My Balance</CardTitle>
                <CardDescription>{new Date().getFullYear()}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 pt-0">
                {myBalances.length === 0 ? (
                  <p className="text-[13px] text-muted-foreground">No balances recorded yet — they're created the first time a request is approved.</p>
                ) : (
                  myBalances.map((b) => {
                    const total = b.allocated + b.carryOver;
                    const pct = total > 0 ? (b.used / total) * 100 : 0;
                    return (
                      <div key={b.id}>
                        <div className="flex items-center justify-between text-[13px]">
                          <span className="text-muted-foreground">{b.leaveTypeName}</span>
                          <span className="font-medium tabular-nums text-foreground">{b.remaining.toFixed(1)}<span className="text-muted-foreground"> / {total.toFixed(1)}d</span></span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, pct)}%` }} />
                        </div>
                      </div>
                    );
                  })
                )}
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
                <CardDescription>All employees · allocated / used / carryover / remaining</CardDescription>
              </div>
              {canExport && (
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("leave-balances", balances)}>
                  <Download className="h-4 w-4" /> Export
                </Button>
              )}
            </CardHeader>
            <CardContent>
              <BalancesTable balances={balances as EmployeeLeaveBalance[]} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* POLICIES */}
        <TabsContent value="policies" className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Leave Types</CardTitle>
                <CardDescription>Categories employees can request against</CardDescription>
              </div>
              {canManageMasterData && (
                <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-leave-type")}>
                  <Plus className="h-4 w-4" /> New leave type
                </Button>
              )}
            </CardHeader>
            <CardContent className="pt-0">
              {leaveTypes.length === 0 ? (
                <EmptyState
                  icon={Tag}
                  title="No leave types configured"
                  description="Create your first leave type (e.g. Annual, Sick) to start building policies."
                  primaryLabel={canManageMasterData ? "New leave type" : undefined}
                  primaryAction={canManageMasterData ? () => openActionById("create-leave-type") : undefined}
                />
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {(leaveTypes as LeaveType[]).map((t) => {
                    const Icon = typeIcon(t.code);
                    const tone = colorTone(t.color);
                    const p = t.policy;
                    return (
                      <Card key={t.id} className="flex flex-col p-5">
                        <div className="flex items-start gap-3">
                          <div className={cn(
                            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1",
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
                            <p className="truncate text-[14px] font-semibold text-foreground">{t.name}</p>
                            <div className="mt-1 flex items-center gap-1.5">
                              <Badge variant={t.isPaid ? "success" : "secondary"} size="sm">{t.isPaid ? "Paid" : "Unpaid"}</Badge>
                              {!t.isActive && <Badge variant="secondary" size="sm">Inactive</Badge>}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-0.5">
                            {canManageMasterData && (
                              <button
                                className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                title="Edit leave type"
                                onClick={() => openEditSheet("create-leave-type", t.id, "leaveTypes", { title: `Edit ${t.name}` })}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canManageMasterData && (
                              <button
                                className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                                title="Delete leave type"
                                onClick={() =>
                                  openConfirm({
                                    title: `Delete ${t.name}?`,
                                    description: "Leave types already in use are deactivated instead of deleted.",
                                    tone: "destructive",
                                    confirmLabel: "Delete",
                                    onConfirm: async () => {
                                      try {
                                        await performDelete("leaveTypes", t.id);
                                        toast.success(`${t.name} removed`);
                                      } catch {
                                        toast.error("Failed to delete leave type");
                                      }
                                    },
                                  })
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        {p ? (
                          <div className="mt-4 space-y-2 border-t border-border pt-3">
                            <Row label="Accrual" value={p.accrualRate ? `${p.accrualRate} days / ${p.accrualBasis.toLowerCase().replace("_", " ")}` : capitalize(p.accrualBasis.toLowerCase().replace("_", " "))} />
                            <Row label="Carryover limit" value={p.carryOverLimit ? `Up to ${p.carryOverLimit} days` : "None"} />
                            <Row label="Waiting period" value={p.waitingPeriodMonths > 0 ? `${p.waitingPeriodMonths} months` : "Available from day 1"} />
                            <Row label="Approval" value={p.requiresApproval ? "Required" : "Auto-approved"} />
                          </div>
                        ) : (
                          <div className="mt-4 border-t border-border pt-3">
                            <p className="text-[13px] text-muted-foreground">
                              No policy configured for this leave type yet — requests against it are approved manually and draw no standing balance.
                            </p>
                            {canManageMasterData && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="mt-2 gap-1.5"
                                onClick={() => openActionById("create-leave-policy", { initialValues: { leaveTypeId: t.id } })}
                              >
                                <Plus className="h-3.5 w-3.5" /> Add policy
                              </Button>
                            )}
                          </div>
                        )}
                      </Card>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Leave Policies</CardTitle>
                <CardDescription>Accrual, carryover & eligibility rules — enforced when a request is submitted</CardDescription>
              </div>
              {canManageMasterData && (
                <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-leave-policy")}>
                  <Plus className="h-4 w-4" /> New leave policy
                </Button>
              )}
            </CardHeader>
            <CardContent>
              <PoliciesTable policies={leavePolicies as LeavePolicy[]} isLoading={policiesLoading} canManage={canManageMasterData} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* HOLIDAYS */}
        <TabsContent value="holidays" className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Public & Company Holidays</CardTitle>
                <CardDescription>Holidays inside a leave range aren't charged against the employee's balance</CardDescription>
              </div>
              {canManageMasterData && (
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openActionById("create-holiday")}>
                  <Plus className="h-4 w-4" /> Add holiday
                </Button>
              )}
            </CardHeader>
            <CardContent className="pt-0">
              {holidaysLoading ? (
                <div className="flex items-center justify-center py-16">
                  <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
                </div>
              ) : holidays.length === 0 ? (
                <EmptyState icon={Sun} title="No holidays configured" description="Add public or company holidays to populate the calendar." />
              ) : (
                <div className="overflow-hidden rounded-xl border border-border">
                  <div className="grid grid-cols-[minmax(140px,1fr)_120px_120px_minmax(160px,1fr)_100px] gap-4 border-b border-border bg-muted/40 px-5 py-3 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <span>Holiday</span>
                    <span>Date</span>
                    <span>Day</span>
                    <span>Region</span>
                    <span className="text-right">Type</span>
                  </div>
                  <div className="divide-y divide-border">
                    {(holidays as PublicHoliday[])
                      .slice()
                      .sort((a, b) => a.date.localeCompare(b.date))
                      .map((h) => (
                        <div key={h.id} className="grid grid-cols-[minmax(140px,1fr)_120px_120px_minmax(160px,1fr)_100px] items-center gap-4 px-5 py-3 transition-colors hover:bg-muted/30">
                          <div className="flex items-center gap-2">
                            <Sun className="h-4 w-4 text-amber-500" />
                            <span className="text-[13px] font-medium text-foreground">{h.name}</span>
                          </div>
                          <span className="text-[13px] tabular-nums text-muted-foreground">{fmtDate(h.date)}</span>
                          <span className="text-[13px] text-muted-foreground">{new Date(h.date).toLocaleDateString("en-US", { weekday: "long" })}</span>
                          <div className="flex flex-wrap gap-1">
                            <Badge variant="outline" size="sm">{h.region ?? "All"}</Badge>
                          </div>
                          <div className="text-right">
                            <Badge variant={h.type === "COMPANY" ? "default" : h.type === "REGIONAL" ? "info" : "secondary"} size="sm">
                              {capitalize(h.type.toLowerCase())}
                            </Badge>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}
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

function RequestsTable({ items, isLoading, isError, onRetry }: { items: LeaveRequest[]; isLoading: boolean; isError?: boolean; onRetry?: () => void }) {
  const canExport = useCanExport("leave");
  const user = useAuthStore((s) => s.user);
  const canDecide = useCanDecide();
  // The default HR Manager role holds no `delete` on any module — showing an
  // ungated bulk Delete guarantees a 403 on the first thing they try.
  const canDelete = useCan("leave", "delete");
  const columns: Column<LeaveRequest>[] = [
    {
      key: "employeeName",
      header: "Employee",
      width: "min-w-[220px]",
      sortValue: (r) => r.employeeName,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <EmployeeAvatar name={r.employeeName} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.employeeName}</p>
            <p className="truncate text-[12px] text-muted-foreground">{r.reason ?? "—"}</p>
          </div>
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      width: "w-[150px]",
      sortValue: (r) => r.type,
      cell: (r) => {
        const Icon = typeIcon(r.type);
        return (
          <Badge variant={colorTone(r.color)} size="sm">
            <Icon className="h-3 w-3" />
            {r.type}
          </Badge>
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
      key: "isPaid",
      header: "Paid",
      width: "w-[80px]",
      sortValue: (r) => (r.isPaid ? 1 : 0),
      cell: (r) => <Badge variant={r.isPaid ? "success" : "secondary"} size="sm">{r.isPaid ? "Paid" : "Unpaid"}</Badge>,
    },
    {
      key: "status",
      header: "Status",
      width: "w-[120px]",
      sortValue: (r) => r.status,
      cell: (r) => <Badge variant={STATUS_TONE[r.status] ?? "secondary"} dot size="sm">{statusLabel(r.status)}</Badge>,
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
      cell: (r) => {
        const canAct = canDecide(r.employeeId) && canActOnLeaveRow(r.status, user?.leaveApprovalScope);
        return (
          <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
            {canAct && (
              <>
                <Button
                  size="icon-sm"
                  variant="outline"
                  className="text-success hover:bg-success/10 hover:text-success"
                  onClick={() => changeStatus("leave", [r.id], "approved")}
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
                      description: `${r.employeeName} will be notified that their ${r.type} request was rejected.`,
                      tone: "destructive",
                      onConfirm: () => changeStatus("leave", [r.id], "rejected"),
                    })
                  }
                  title="Reject"
                >
                  <XCircle className="h-3.5 w-3.5" />
                </Button>
              </>
            )}
            <EntityRowActions
              entity="leave" module="leave"
              id={r.id}
              name={`${r.employeeName}'s ${r.type} request`}
              editActionId="create-leave"
              approveStatus={canAct ? "approved" : undefined}
              rejectStatus={canAct ? "rejected" : undefined}
            />
          </div>
        );
      },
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
        description="Leave requests appear here as soon as they are submitted."
        primaryLabel="New request"
        primaryAction={() => openActionById("create-leave")}
      />
    );
  }

  return (
    <DataTable
      columns={columns}
      data={items}
      isError={isError}
      onRetry={onRetry}
      getRowId={(r) => r.id}
      searchKeys={["employeeName", "type", "status", "reason"]}
      searchPlaceholder="Search requests..."
      defaultSort={{ key: "appliedDate", dir: "desc" }}
      pageSize={10}
      bulkActions={[
        {
          label: "Approve",
          icon: CheckCircle2,
          onClick: async (sel) => {
            const eligible = sel.filter((r) => canDecide(r.employeeId) && canActOnLeaveRow(r.status, user?.leaveApprovalScope));
            const skipped = sel.length - eligible.length;
            await changeStatus("leave", eligible.map((r) => r.id), "approved");
            if (skipped > 0) toast.error(`${skipped} skipped (your own, or not in your approval stage)`);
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
              onConfirm: async () => {
                const eligible = sel.filter((r) => canDecide(r.employeeId) && canActOnLeaveRow(r.status, user?.leaveApprovalScope));
                const skipped = sel.length - eligible.length;
                await changeStatus("leave", eligible.map((r) => r.id), "rejected");
                if (skipped > 0) toast.error(`${skipped} skipped (your own, or not in your approval stage)`);
              },
            }),
        },
        ...(canExport ? [{ label: "Export", icon: Download, onClick: (sel: LeaveRequest[]) => quickExport("leave-requests", sel), variant: "outline" as const }] : []),
        ...(canDelete
          ? [
              {
                label: "Delete",
                variant: "destructive" as const,
                onClick: async (sel: LeaveRequest[]) => {
                  await performBulkDelete("leave", sel.map((r) => r.id));
                },
              },
            ]
          : []),
      ]}
    />
  );
}

function BalancesTable({ balances }: { balances: EmployeeLeaveBalance[] }) {
  const canEdit = useCan("leave", "edit");
  const columns: Column<EmployeeLeaveBalance>[] = [
    {
      key: "employeeName",
      header: "Employee",
      width: "min-w-[220px]",
      sortValue: (r) => r.employeeName,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <EmployeeAvatar name={r.employeeName} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.employeeName}</p>
            <p className="truncate text-[12px] text-muted-foreground">{r.department}</p>
          </div>
        </div>
      ),
    },
    {
      key: "leaveTypeName",
      header: "Leave Type",
      width: "w-[140px]",
      sortValue: (r) => r.leaveTypeName,
      cell: (r) => <Badge variant={colorTone(r.color)} size="sm">{r.leaveTypeName}</Badge>,
    },
    {
      key: "allocated",
      header: "Allocated",
      width: "w-[100px]",
      align: "right",
      sortValue: (r) => r.allocated,
      cell: (r) => <span className="text-[13px] tabular-nums text-foreground">{r.allocated.toFixed(1)}d</span>,
    },
    {
      key: "carryOver",
      header: "Carryover",
      width: "w-[110px]",
      align: "right",
      sortValue: (r) => r.carryOver,
      cell: (r) => <span className="text-[13px] tabular-nums text-muted-foreground">+{r.carryOver.toFixed(1)}d</span>,
    },
    {
      key: "used",
      header: "Used",
      width: "w-[100px]",
      align: "right",
      sortValue: (r) => r.used,
      cell: (r) => <span className="text-[13px] tabular-nums text-warning font-medium">{r.used.toFixed(1)}d</span>,
    },
    {
      key: "remaining",
      header: "Remaining",
      width: "min-w-[180px]",
      align: "right",
      sortValue: (r) => r.remaining,
      cell: (r) => {
        const total = r.allocated + r.carryOver;
        const pct = total > 0 ? (r.remaining / total) * 100 : 0;
        const low = pct < 25;
        return (
          <div className="flex flex-col items-end gap-1">
            <span className={cn("text-[13px] font-semibold tabular-nums", low ? "text-destructive" : "text-success")}>
              {r.remaining.toFixed(1)}d
            </span>
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
              <div className={cn("h-full rounded-full", low ? "bg-destructive" : "bg-success")} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
            </div>
          </div>
        );
      },
    },
    ...(canEdit ? [{
      key: "actions",
      header: "",
      align: "right" as const,
      hideable: false,
      width: "w-[60px]",
      cell: (r: EmployeeLeaveBalance) => (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Adjust ${r.employeeName}'s ${r.leaveTypeName} balance`}
          onClick={() =>
            openActionById("adjust-leave-balance", {
              title: `${r.employeeName} · ${r.leaveTypeName} ${r.year}`,
              initialValues: { employeeId: r.employeeId, leaveTypeId: r.leaveTypeId, year: r.year, allocated: r.allocated, carryOver: r.carryOver },
            })
          }
        >
          <Pencil className="h-4 w-4" />
        </Button>
      ),
    }] : []),
  ];

  if (balances.length === 0) {
    return <EmptyState icon={Scale} title="No balances yet" description="Balances are created automatically the first time a leave request is approved." />;
  }

  return (
    <DataTable
      columns={columns}
      data={balances}
      getRowId={(r) => r.id}
      searchKeys={["employeeName", "department", "leaveTypeName"]}
      searchPlaceholder="Search employees..."
      defaultSort={{ key: "employeeName", dir: "asc" }}
      pageSize={10}
    />
  );
}

function PoliciesTable({ policies, isLoading, canManage }: { policies: LeavePolicy[]; isLoading: boolean; canManage: boolean }) {
  const columns: Column<LeavePolicy>[] = [
    {
      key: "leaveTypeName",
      header: "Leave Type",
      width: "min-w-[160px]",
      sortValue: (p) => p.leaveTypeName,
      cell: (p) => {
        const Icon = typeIcon(p.leaveTypeCode);
        return (
          <Badge variant={colorTone(p.leaveTypeColor)} size="sm">
            <Icon className="h-3 w-3" />
            {p.leaveTypeName}
          </Badge>
        );
      },
    },
    {
      key: "name",
      header: "Policy",
      width: "min-w-[200px]",
      sortValue: (p) => p.name,
      cell: (p) => (
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-foreground">{p.name}</p>
          {p.description && <p className="truncate text-[12px] text-muted-foreground">{p.description}</p>}
        </div>
      ),
    },
    {
      key: "scope",
      header: "Scope",
      width: "w-[130px]",
      sortValue: (p) => p.scope,
      cell: (p) => (
        <Badge variant={p.scope === "tenant" ? "info" : "secondary"} size="sm">
          {p.scope === "tenant" ? <Globe className="h-3 w-3" /> : <Building2 className="h-3 w-3" />}
          {p.scope === "tenant" ? "Tenant-wide" : "Workspace"}
        </Badge>
      ),
    },
    {
      key: "accrualRate",
      header: "Accrual",
      width: "min-w-[140px]",
      sortValue: (p) => p.accrualRate ?? 0,
      cell: (p) => (
        <span className="text-[13px] tabular-nums text-foreground">
          {p.accrualRate ? `${p.accrualRate}d` : "—"} <span className="text-muted-foreground">/ {capitalize(p.accrualBasis.toLowerCase().replace("_", " "))}</span>
        </span>
      ),
    },
    {
      key: "carryOverLimit",
      header: "Carryover",
      width: "w-[110px]",
      align: "right",
      sortValue: (p) => p.carryOverLimit ?? 0,
      cell: (p) => <span className="text-[13px] tabular-nums text-muted-foreground">{p.carryOverLimit ? `${p.carryOverLimit}d` : "None"}</span>,
    },
    {
      key: "waitingPeriodMonths",
      header: "Waiting",
      width: "w-[100px]",
      align: "right",
      sortValue: (p) => p.waitingPeriodMonths,
      cell: (p) => <span className="text-[13px] tabular-nums text-foreground">{p.waitingPeriodMonths > 0 ? `${p.waitingPeriodMonths}mo` : "Day 1"}</span>,
    },
    {
      key: "requiresApproval",
      header: "Approval",
      width: "w-[110px]",
      sortValue: (p) => (p.requiresApproval ? 1 : 0),
      cell: (p) => <Badge variant={p.requiresApproval ? "warning" : "success"} size="sm">{p.requiresApproval ? "Required" : "Auto"}</Badge>,
    },
    {
      key: "isActive",
      header: "Status",
      width: "w-[100px]",
      sortValue: (p) => (p.isActive ? 1 : 0),
      cell: (p) => <Badge variant={p.isActive ? "success" : "secondary"} dot size="sm">{p.isActive ? "Active" : "Inactive"}</Badge>,
    },
    {
      key: "actions",
      header: "",
      width: "w-[80px]",
      align: "right",
      hideable: false,
      cell: (p) => (
        <div onClick={(e) => e.stopPropagation()}>
          <EntityRowActions entity="leavePolicies" module="settings" id={p.id} name={p.name} editActionId="create-leave-policy" />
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

  if (policies.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No leave policies configured"
        description="Create a policy to define accrual, carryover and eligibility rules for a leave type."
        primaryLabel={canManage ? "New leave policy" : undefined}
        primaryAction={canManage ? () => openActionById("create-leave-policy") : undefined}
      />
    );
  }

  return (
    <DataTable
      columns={columns}
      data={policies}
      getRowId={(p) => p.id}
      searchKeys={["name", "leaveTypeName", "description"]}
      searchPlaceholder="Search policies..."
      defaultSort={{ key: "leaveTypeName", dir: "asc" }}
      pageSize={10}
      bulkActions={
        canManage
          ? [
              {
                label: "Delete",
                variant: "destructive" as const,
                onClick: async (sel: LeavePolicy[]) => {
                  await performBulkDelete("leavePolicies", sel.map((p) => p.id));
                  toast.success(`${sel.length} polic${sel.length > 1 ? "ies" : "y"} deleted`);
                },
              },
            ]
          : []
      }
    />
  );
}
