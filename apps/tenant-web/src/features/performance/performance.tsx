"use client";

import { hasLeft } from "@/lib/employee-status";
import * as React from "react";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  OrbitaDialog, OrbitaDialogContent, OrbitaDialogHeader, OrbitaDialogBody, OrbitaDialogFooter,
} from "@/components/ui/orbita-dialog";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Column } from "@/components/shared/data-table";
import { cn } from "@/lib/utils";
import {
  BarChart, Bar, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from "recharts";
import {
  TrendingUp, Plus, Download, FileText, Star, Target, Users, CheckCircle2, Clock,
  CalendarClock, Sparkles, MessageSquare, Pencil, Trash2, Check, X, CalendarDays,
} from "lucide-react";
import { openActionById, openEditSheet } from "@/lib/orbita/action-registry";
import { EntityRowActions } from "@/components/shared/row-actions";
import { openAction, openConfirm } from "@/lib/orbita/modal-store";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api/client";
import { usePerformance, usePerformanceCycles, usePerformanceObjectives, usePerformanceTemplates, useOneOnOnes, useEmployees } from "@/hooks/use-entities";
import { useCalibrationBoard, useSetCalibrationRating } from "@/hooks/use-calibration";
import { useCan, usePermission } from "@/hooks/use-permission";
import { useUser } from "@/lib/stores/auth-store";
import type {
  PerformanceReview, PerformanceCycle, PerformanceObjective, PerformanceKeyResult,
  PerformanceConfidence, PerformanceObjectiveStatus, ReviewType, PerformanceReviewTemplate, PerformanceReviewTemplateQuestion, OneOnOne, PerformanceBoxRating,
} from "@/types";

/* ------------------------------------------------------------------ */
/*  Display helpers                                                    */
/* ------------------------------------------------------------------ */

const REVIEW_TYPE_LABEL: Record<string, string> = {
  SELF: "Self",
  MANAGER: "Manager",
  PEER: "Peer",
  THREE_SIXTY: "360°",
};
const REVIEW_TYPE_VARIANT: Record<string, "default" | "info" | "warning" | "secondary"> = {
  SELF: "warning",
  MANAGER: "default",
  PEER: "info",
  THREE_SIXTY: "secondary",
};

const REVIEW_STATUS_LABEL: Record<string, string> = {
  NOT_STARTED: "Not started",
  IN_PROGRESS: "In progress",
  SUBMITTED: "Submitted",
  COMPLETED: "Completed",
};
const REVIEW_STATUS_VARIANT: Record<string, "secondary" | "warning" | "info" | "success"> = {
  NOT_STARTED: "secondary",
  IN_PROGRESS: "warning",
  SUBMITTED: "info",
  COMPLETED: "success",
};

const CYCLE_TYPE_LABEL: Record<string, string> = {
  QUARTERLY: "Quarterly",
  ANNUAL: "Annual",
  MID_YEAR: "Mid-year",
  CUSTOM: "Custom",
};

const CYCLE_STATUS_LABEL: Record<string, string> = { DRAFT: "Draft", ACTIVE: "Active", CLOSED: "Closed" };
const CYCLE_STATUS_VARIANT: Record<string, "secondary" | "success" | "info"> = { DRAFT: "info", ACTIVE: "success", CLOSED: "secondary" };

const CONFIDENCE_LABEL: Record<string, string> = { LOW: "Low", MEDIUM: "Medium", HIGH: "High" };
const CONFIDENCE_VARIANT: Record<string, "success" | "warning" | "destructive"> = { HIGH: "success", MEDIUM: "warning", LOW: "destructive" };

const OBJECTIVE_STATUS_LABEL: Record<string, string> = { ON_TRACK: "On track", AT_RISK: "At risk", OFF_TRACK: "Off track", COMPLETED: "Completed" };
const OBJECTIVE_STATUS_VARIANT: Record<string, "success" | "warning" | "destructive" | "secondary"> = {
  ON_TRACK: "success", AT_RISK: "warning", OFF_TRACK: "destructive", COMPLETED: "secondary",
};

const BOX_LABEL: Record<PerformanceBoxRating, string> = { LOW: "Low", CORE: "Core", HIGH: "High" };

const ONE_ON_ONE_STATUS_VARIANT: Record<string, "secondary" | "success" | "destructive"> = {
  SCHEDULED: "secondary",
  COMPLETED: "success",
  CANCELLED: "destructive",
};

const fmtDate = (iso?: string | null) => {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
};

const fmtDateTime = (iso?: string | null) => {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  } catch {
    return iso;
  }
};

function ScoreStars({ value }: { value?: number | null }) {
  if (!value) return <span className="text-[13px] text-muted-foreground">—</span>;
  return (
    <span className="inline-flex items-center gap-1">
      <span className="text-[13px] font-semibold tabular-nums text-foreground">{value.toFixed(1)}</span>
      <span className="inline-flex items-center">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star
            key={i}
            className={cn("h-3 w-3", i <= Math.round(value) ? "fill-amber-400 text-amber-400" : "fill-muted text-muted")}
          />
        ))}
      </span>
    </span>
  );
}

function ProgressBar({ value, tone = "primary" }: { value: number; tone?: "primary" | "success" | "warning" | "destructive" }) {
  const toneMap = { primary: "bg-primary", success: "bg-success", warning: "bg-warning", destructive: "bg-destructive" };
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
      <div className={cn("h-full rounded-full transition-all", toneMap[tone])} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

function progressTone(v: number) {
  if (v >= 70) return "success" as const;
  if (v >= 40) return "primary" as const;
  return "warning" as const;
}

const inputClass = "h-9 rounded-lg border border-input bg-card px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

/** Client-side CSV blob download — same pattern as the Attendance export button. */
async function exportReviewsCsv() {
  try {
    const res = await fetch("/api/performance-reviews/export", { method: "GET", credentials: "same-origin", headers: { Accept: "text/csv" } });
    if (!res.ok) throw new Error("Export failed");
    const text = await res.text();
    const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `performance-reviews-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success("Reviews exported");
  } catch {
    toast.error("Failed to export reviews");
  }
}

/* ------------------------------------------------------------------ */
/*  Module                                                             */
/* ------------------------------------------------------------------ */

export function PerformanceModule() {
  // Notices link here with ?tab=… (e.g. a new 1:1 opens the 1:1s tab).
  const [tab, setTab] = React.useState("reviews");
  React.useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t && ["reviews", "okrs", "11s", "calibration", "cycles"].includes(t)) setTab(t);
  }, []);
  const { items: reviews, isLoading } = usePerformance();
  const { items: cycles } = usePerformanceCycles();
  const canCreate = useCan("performance", "create");
  const canExport = useCan("performance", "export");
  const canManageTemplates = useCan("performance", "edit");
  // Calibration is how managers and HR rate people, so it isn't shown to someone who only sees their own reviews.
  const seesOthers = usePermission("performance", "view").scope !== "own";
  const [templatesOpen, setTemplatesOpen] = React.useState(false);

  const activeCycles = cycles.filter((c) => c.status === "ACTIVE").length;
  // A submitted review is written; it only waits for sign-off. Same rule as the dashboard.
  const dueCount = reviews.filter((r) => r.status === "NOT_STARTED" || r.status === "IN_PROGRESS").length;
  const completedCount = reviews.filter((r) => r.status === "COMPLETED").length;
  const scoredReviews = reviews.filter((r) => typeof r.score === "number" && (r.score ?? 0) > 0);
  const avgScore = scoredReviews.length > 0 ? scoredReviews.reduce((s, r) => s + (r.score || 0), 0) / scoredReviews.length : 0;

  return (
    <ModuleScaffold>
      <PageHeader
        title="Performance Reviews"
        description="Reviews, OKRs and goals"
        icon={<TrendingUp className="h-5 w-5" />}
        breadcrumbs={[{ label: "Talent" }, { label: "Performance" }]}
        actions={
          <React.Fragment>
            {canManageTemplates && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setTemplatesOpen(true)}>
                <FileText className="h-4 w-4" /> Templates
              </Button>
            )}
            {canExport && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => exportReviewsCsv()}>
                <Download className="h-4 w-4" /> Export
              </Button>
            )}
            {canCreate && (
              <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-review")}>
                <Plus className="h-4 w-4" /> New review
              </Button>
            )}
          </React.Fragment>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active Cycles" value={activeCycles} icon={CalendarClock} tone="primary" />
        <StatCard label="Reviews Due" value={dueCount} icon={Clock} tone="warning" />
        <StatCard label="Completed" value={completedCount} icon={CheckCircle2} tone="success" />
        <StatCard label="Avg Score" value={avgScore > 0 ? `${avgScore.toFixed(1)} / 5` : "—"} icon={Star} tone="info" />
      </div>

      <Tabs value={tab} onValueChange={setTab} className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="reviews" className="gap-1.5"><Users className="h-4 w-4" /> Reviews</TabsTrigger>
          <TabsTrigger value="okrs" className="gap-1.5"><Target className="h-4 w-4" /> OKRs</TabsTrigger>
          <TabsTrigger value="11s" className="gap-1.5"><MessageSquare className="h-4 w-4" /> 1:1s</TabsTrigger>
          {seesOthers && (
            <TabsTrigger value="calibration" className="gap-1.5"><Sparkles className="h-4 w-4" /> Calibration</TabsTrigger>
          )}
          <TabsTrigger value="cycles" className="gap-1.5"><CalendarClock className="h-4 w-4" /> Cycles</TabsTrigger>
        </TabsList>

        <TabsContent value="reviews">
          <ReviewsTable reviews={reviews} isLoading={isLoading} />
        </TabsContent>
        <TabsContent value="okrs">
          <OkrsGrid />
        </TabsContent>
        <TabsContent value="11s">
          <OneOnOnesList />
        </TabsContent>
        {seesOthers && (
          <TabsContent value="calibration">
            <CalibrationView cycles={cycles} />
          </TabsContent>
        )}
        <TabsContent value="cycles">
          <CyclesList />
        </TabsContent>
      </Tabs>

      {templatesOpen && <TemplatesManager onClose={() => setTemplatesOpen(false)} />}
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/*  Reviews table                                                      */
/* ------------------------------------------------------------------ */

function ReviewsTable({ reviews, isLoading }: { reviews: PerformanceReview[]; isLoading: boolean }) {
  const { bulkDelete, update } = usePerformance();
  const canCreate = useCan("performance", "create");
  const canSignOff = useCan("performance", "approve");
  const canDelete = useCan("performance", "delete");
  const myEmployeeId = useUser()?.employeeId;

  const writeReview = (r: PerformanceReview) =>
    openAction({
      id: "write-review",
      title: r.type === "SELF" ? "Your self-assessment" : `Review ${r.employeeName}`,
      description: `${r.cycleName} · due ${fmtDate(r.dueDate)}`,
      icon: TrendingUp,
      submitLabel: "Save review",
      crudEntity: "performanceReviews",
      crudMode: "update",
      editId: r.id,
      fields: [
        { name: "score", label: "Score (0–5)", type: "number", min: 0, max: 5, required: true },
        { name: "status", label: "When you save", type: "select", required: true, options: [
          { label: "Keep as a draft", value: "IN_PROGRESS" },
          { label: "Submit to HR", value: "SUBMITTED" },
        ] },
        { name: "comments", label: "Feedback", type: "textarea", rows: 6, colSpan: 2, required: true, placeholder: "What went well, what to work on next" },
      ],
    });

  const signOff = (r: PerformanceReview) =>
    openConfirm({
      title: `Sign off ${r.employeeName}'s review?`,
      description: [
        `${REVIEW_TYPE_LABEL[r.type] ?? r.type} review by ${r.reviewerName ?? "—"}${r.score != null ? `, scored ${r.score} out of 5` : ""}.`,
        r.comments ? `“${r.comments}”` : "",
        "After this, only HR can change it.",
      ].filter(Boolean).join(" "),
      confirmLabel: "Sign off",
      onConfirm: async () => {
        await update(r.id, { status: "COMPLETED" }).catch(() => undefined);
      },
    });

  const columns: Column<PerformanceReview>[] = [
    {
      key: "employeeName",
      header: "Employee",
      sticky: true,
      width: "180px",
      sortValue: (r) => r.employeeName ?? "",
      cell: (r) => (
        <div className="flex items-center gap-3">
          <EmployeeAvatar name={r.employeeName ?? "?"} size="sm" />
          <p className="text-[13px] font-medium text-foreground">{r.employeeName ?? "—"}</p>
        </div>
      ),
    },
    {
      key: "reviewerName",
      header: "Reviewer",
      width: "minmax(110px, 1fr)",
      sortValue: (r) => r.reviewerName ?? "",
      cell: (r) => <span className="text-[13px] text-foreground">{r.reviewerName ?? "—"}</span>,
    },
    {
      key: "cycleName",
      header: "Cycle",
      width: "minmax(110px, 1fr)",
      sortValue: (r) => r.cycleName ?? "",
      cell: (r) => <span className="text-[13px] text-foreground">{r.cycleName ?? "—"}</span>,
    },
    {
      key: "type",
      header: "Type",
      width: "90px",
      sortValue: (r) => r.type,
      cell: (r) => <Badge variant={REVIEW_TYPE_VARIANT[r.type] ?? "default"}>{REVIEW_TYPE_LABEL[r.type] ?? r.type}</Badge>,
    },
    {
      key: "status",
      header: "Status",
      width: "110px",
      sortValue: (r) => r.status,
      cell: (r) => <Badge variant={REVIEW_STATUS_VARIANT[r.status] ?? "secondary"} dot>{REVIEW_STATUS_LABEL[r.status] ?? r.status}</Badge>,
    },
    {
      key: "score",
      header: "Score",
      width: "120px",
      align: "right",
      sortValue: (r) => r.score ?? 0,
      cell: (r) => <div className="flex justify-end"><ScoreStars value={r.score} /></div>,
    },
    {
      key: "dueDate",
      header: "Due date",
      width: "115px",
      sortValue: (r) => r.dueDate ?? "",
      cell: (r) => <span className="text-[13px] tabular-nums text-muted-foreground">{fmtDate(r.dueDate)}</span>,
    },
    {
      key: "actions",
      header: "",
      width: "130px",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {!!myEmployeeId && r.reviewerId === myEmployeeId && r.status !== "COMPLETED" && (
            <Button size="sm" variant="outline" onClick={() => writeReview(r)}>
              {r.status === "NOT_STARTED" ? "Write review" : "Edit review"}
            </Button>
          )}
          {canSignOff && r.status === "SUBMITTED" && r.reviewerId !== myEmployeeId && r.employeeId !== myEmployeeId && (
            <Button size="sm" variant="outline" onClick={() => signOff(r)}>Sign off</Button>
          )}
          <EntityRowActions entity="performanceReviews" module="performance" id={r.id} name={r.employeeName ?? r.id} editActionId="create-review" />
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

  if (reviews.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No performance reviews"
        description={canCreate ? "Kick off a review cycle to start collecting feedback and scores." : "Your reviews show here once a cycle starts."}
        primaryLabel={canCreate ? "New review" : undefined}
        primaryAction={canCreate ? () => openActionById("create-review") : undefined}
      />
    );
  }

  return (
    <DataTable
      columns={columns}
      data={reviews}
      getRowId={(r) => r.id}
      searchKeys={["employeeName", "reviewerName", "cycleName", "type", "status"]}
      searchPlaceholder="Search reviews..."
      defaultSort={{ key: "dueDate", dir: "asc" }}
      pageSize={12}
      bulkActions={!canDelete ? [] : [
        {
          label: "Delete",
          icon: Trash2,
          onClick: (sel) =>
            openConfirm({
              title: `Delete ${sel.length} review${sel.length === 1 ? "" : "s"}?`,
              description: "This will soft-delete the selected records.",
              tone: "destructive",
              confirmLabel: "Delete",
              onConfirm: () => bulkDelete(sel.map((r) => r.id)).catch(() => undefined),
            }),
        },
      ]}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Cycles                                                             */
/* ------------------------------------------------------------------ */

function CyclesList() {
  const { items: cycles, isLoading } = usePerformanceCycles();
  const canCreate = useCan("performance", "create");

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        {canCreate && (
          <Button size="sm" className="gap-1.5" onClick={() => openActionById("create-cycle")}>
            <Plus className="h-4 w-4" /> New cycle
          </Button>
        )}
      </div>
      {cycles.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="No review cycles"
          description={canCreate ? "Create a cycle to start scheduling reviews within a period." : "Review cycles show here once HR sets one up."}
          primaryLabel={canCreate ? "New cycle" : undefined}
          primaryAction={canCreate ? () => openActionById("create-cycle") : undefined}
        />
      ) : (
        cycles.map((c: PerformanceCycle) => (
          <Card key={c.id}>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
                  <CalendarClock className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-[15px]">{c.name}</CardTitle>
                    <Badge variant={CYCLE_STATUS_VARIANT[c.status] ?? "secondary"} dot>{CYCLE_STATUS_LABEL[c.status] ?? c.status}</Badge>
                  </div>
                  <CardDescription className="mt-0.5 text-[12px] tabular-nums">{fmtDate(c.startDate)} → {fmtDate(c.endDate)}</CardDescription>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="default">{CYCLE_TYPE_LABEL[c.type] ?? c.type}</Badge>
                <EntityRowActions entity="performanceCycles" module="performance" id={c.id} name={c.name} editActionId="create-cycle" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <p className="text-[12px] text-muted-foreground">Reviews</p>
                  <p className="text-[15px] font-semibold tabular-nums text-foreground">{c.reviewCount}</p>
                </div>
                <div>
                  <p className="text-[12px] text-muted-foreground">Completion</p>
                  <p className="text-[15px] font-semibold tabular-nums text-foreground">{c.completion}%</p>
                </div>
                <div className="col-span-2">
                  <p className="text-[12px] text-muted-foreground">Progress</p>
                  <div className="mt-1.5">
                    <ProgressBar value={c.completion} tone={progressTone(c.completion)} />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  OKRs                                                                */
/* ------------------------------------------------------------------ */

function OkrsGrid() {
  const { items: objectives, isLoading, remove } = usePerformanceObjectives();
  const canCreate = useCan("performance", "create");
  const canEditObjectives = useCan("performance", "edit");
  const canDeleteObjectives = useCan("performance", "delete");
  const [editing, setEditing] = React.useState<PerformanceObjective | null>(null);
  const [creating, setCreating] = React.useState(false);
  const [checkingIn, setCheckingIn] = React.useState<PerformanceObjective | null>(null);
  const myEmployeeId = useUser()?.employeeId;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  const teams = Array.from(new Set(objectives.map((o) => o.team)));

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        {canCreate && (
          <Button size="sm" className="gap-1.5" onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" /> New objective
          </Button>
        )}
      </div>

      {objectives.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No objectives yet"
          description={canCreate ? "Create an objective and its key results to start tracking OKRs." : "Objectives and their key results show here."}
          primaryLabel={canCreate ? "New objective" : undefined}
          primaryAction={canCreate ? () => setCreating(true) : undefined}
        />
      ) : (
        teams.map((team) => {
          const items = objectives.filter((o) => o.team === team);
          const avg = Math.round(items.reduce((s, o) => s + o.progress, 0) / items.length);
          return (
            <div key={team} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-foreground">{team}</h3>
                  <Badge variant="secondary">{items.length} objectives</Badge>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[13px] text-muted-foreground">Avg progress</span>
                  <span className="text-[13px] font-semibold tabular-nums text-foreground">{avg}%</span>
                  <div className="w-24"><ProgressBar value={avg} tone={progressTone(avg)} /></div>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {items.map((o) => (
                  <Card key={o.id}>
                    <CardHeader className="flex-row items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{o.cycleName ?? "No cycle"}</p>
                        <CardTitle className="mt-1 text-[14px] leading-snug">{o.title}</CardTitle>
                      </div>
                      <Badge variant={CONFIDENCE_VARIANT[o.confidence]} dot>{CONFIDENCE_LABEL[o.confidence]}</Badge>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex items-center justify-between text-[13px]">
                        <div className="flex items-center gap-2">
                          <EmployeeAvatar name={o.ownerName} size="xs" />
                          <span className="font-medium text-foreground">{o.ownerName}</span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <Target className="h-3.5 w-3.5" />
                          <span className="tabular-nums">{o.keyResults.length} key {o.keyResults.length === 1 ? "result" : "results"}</span>
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[12px]">
                          <span className="text-muted-foreground">Progress</span>
                          <span className="font-semibold tabular-nums text-foreground">{o.progress}%</span>
                        </div>
                        <ProgressBar value={o.progress} tone={progressTone(o.progress)} />
                      </div>
                      <Badge variant={OBJECTIVE_STATUS_VARIANT[o.status] ?? "secondary"} size="sm">{OBJECTIVE_STATUS_LABEL[o.status] ?? o.status}</Badge>
                    </CardContent>
                    <CardFooter className="justify-between">
                      {canEditObjectives ? (
                        <Button variant="ghost" size="sm" className="gap-1 text-[13px]" onClick={() => setEditing(o)}>
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </Button>
                      ) : !!myEmployeeId && o.ownerId === myEmployeeId && o.keyResults.length > 0 ? (
                        <Button variant="ghost" size="sm" className="gap-1 text-[13px]" onClick={() => setCheckingIn(o)}>
                          <TrendingUp className="h-3.5 w-3.5" /> Update progress
                        </Button>
                      ) : <span />}
                      {canDeleteObjectives && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="gap-1 text-[13px] text-destructive hover:text-destructive"
                          onClick={() =>
                            openConfirm({
                              title: `Delete "${o.title}"?`,
                              description: "This will remove the objective and its key results.",
                              tone: "destructive",
                              confirmLabel: "Delete",
                              onConfirm: () => remove(o.id).catch(() => undefined),
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </CardFooter>
                  </Card>
                ))}
              </div>
            </div>
          );
        })
      )}

      {(editing || creating) && (
        <ObjectiveEditor objective={editing} isNew={creating} onClose={() => { setEditing(null); setCreating(false); }} />
      )}
      {checkingIn && <ProgressCheckIn objective={checkingIn} onClose={() => setCheckingIn(null)} />}
    </div>
  );
}

/** The owner's check-in: how far each key result has got, and how the objective is going. */
function ProgressCheckIn({ objective, onClose }: { objective: PerformanceObjective; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [values, setValues] = React.useState<Record<string, string>>(
    () => Object.fromEntries(objective.keyResults.map((kr) => [kr.id, String(kr.currentValue ?? 0)])),
  );
  const [status, setStatus] = React.useState(objective.status);
  const [confidence, setConfidence] = React.useState(objective.confidence);
  const [saving, setSaving] = React.useState(false);

  const handleSave = async () => {
    const bad = objective.keyResults.find((kr) => {
      const v = Number(values[kr.id]);
      return values[kr.id] === "" || !Number.isFinite(v) || v < 0;
    });
    if (bad) return toast.error(`Enter a number of 0 or more for "${bad.title}"`);
    setSaving(true);
    try {
      await apiRequest(`/api/performance-objectives/${objective.id}/progress`, {
        method: "POST",
        body: JSON.stringify({
          status,
          confidence,
          keyResults: objective.keyResults.map((kr) => ({ id: kr.id, currentValue: Number(values[kr.id]) })),
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ["performanceObjectives"] });
      toast.success("Progress updated");
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't update progress");
    } finally {
      setSaving(false);
    }
  };

  return (
    <OrbitaDialog open onOpenChange={(v) => !v && onClose()}>
      <OrbitaDialogContent>
        <OrbitaDialogHeader title="Update progress" description={objective.title} icon={<TrendingUp className="h-5 w-5" />} />
        <OrbitaDialogBody>
          <div className="grid grid-cols-1 gap-4">
            {objective.keyResults.map((kr) => (
              <div key={kr.id} className="flex flex-col gap-1.5">
                <label htmlFor={`kr-${kr.id}`} className="text-[13px] font-medium">{kr.title}</label>
                <div className="flex items-center gap-2">
                  <input
                    id={`kr-${kr.id}`}
                    type="number"
                    min={0}
                    inputMode="decimal"
                    value={values[kr.id] ?? ""}
                    onChange={(e) => setValues((prev) => ({ ...prev, [kr.id]: e.target.value }))}
                    className={cn(inputClass, "w-32")}
                  />
                  <span className="text-[13px] text-muted-foreground">of {kr.targetValue}{kr.unit ? ` ${kr.unit}` : ""}</span>
                </div>
              </div>
            ))}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="okr-status" className="text-[13px] font-medium">Status</label>
                <select id="okr-status" value={status} onChange={(e) => setStatus(e.target.value as PerformanceObjectiveStatus)} className={cn(inputClass, "w-full")}>
                  <option value="ON_TRACK">On track</option>
                  <option value="AT_RISK">At risk</option>
                  <option value="OFF_TRACK">Off track</option>
                  <option value="COMPLETED">Completed</option>
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="okr-confidence" className="text-[13px] font-medium">Confidence</label>
                <select id="okr-confidence" value={confidence} onChange={(e) => setConfidence(e.target.value as PerformanceConfidence)} className={cn(inputClass, "w-full")}>
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                </select>
              </div>
            </div>
          </div>
        </OrbitaDialogBody>
        <OrbitaDialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving} className="gap-1.5"><Check className="h-4 w-4" /> Save progress</Button>
        </OrbitaDialogFooter>
      </OrbitaDialogContent>
    </OrbitaDialog>
  );
}

function ObjectiveEditor({ objective, isNew, onClose }: { objective: PerformanceObjective | null; isNew: boolean; onClose: () => void }) {
  const { create, update } = usePerformanceObjectives();
  const { items: employees } = useEmployees();
  const { items: cycles } = usePerformanceCycles();

  const [ownerId, setOwnerId] = React.useState(objective?.ownerId ?? "");
  const [cycleId, setCycleId] = React.useState(objective?.cycleId ?? "");
  const [title, setTitle] = React.useState(objective?.title ?? "");
  const [confidence, setConfidence] = React.useState(objective?.confidence ?? "MEDIUM");
  const [status, setStatus] = React.useState(objective?.status ?? "ON_TRACK");
  const [keyResults, setKeyResults] = React.useState<Partial<PerformanceKeyResult>[]>(
    objective?.keyResults?.length ? objective.keyResults : [{ title: "", targetValue: 100, currentValue: 0, unit: "%" }],
  );
  const [saving, setSaving] = React.useState(false);

  const updateKr = (i: number, patch: Partial<PerformanceKeyResult>) =>
    setKeyResults((prev) => prev.map((kr, idx) => (idx === i ? { ...kr, ...patch } : kr)));
  const removeKr = (i: number) => setKeyResults((prev) => prev.filter((_, idx) => idx !== i));
  const addKr = () => setKeyResults((prev) => [...prev, { title: "", targetValue: 100, currentValue: 0, unit: "%" }]);

  const handleSave = async () => {
    if (!title.trim()) return toast.error("Title is required");
    if (!ownerId) return toast.error("Owner is required");
    setSaving(true);
    try {
      const payload = {
        ownerId,
        cycleId: cycleId || undefined,
        title: title.trim(),
        confidence,
        status,
        keyResults: keyResults
          .filter((kr) => kr.title?.trim())
          .map((kr) => ({ id: kr.id, title: kr.title!.trim(), targetValue: Number(kr.targetValue) || 0, currentValue: Number(kr.currentValue) || 0, unit: kr.unit })),
      };
      if (isNew) await create(payload);
      else if (objective) await update(objective.id, payload);
      onClose();
    } catch {
      /* surfaced via toast in the mutation hook */
    } finally {
      setSaving(false);
    }
  };

  return (
    <OrbitaDialog open onOpenChange={(v) => !v && onClose()}>
      <OrbitaDialogContent size="lg">
        <OrbitaDialogHeader title={isNew ? "New objective" : `Edit objective`} description="Objective and its key results" icon={<Target className="h-5 w-5" />} />
        <OrbitaDialogBody>
          <div className="grid grid-cols-1 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-medium">Objective</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Ship v3 platform with sub-200ms p95 latency" className={inputClass} />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium">Owner</label>
                <select value={ownerId} onChange={(e) => setOwnerId(e.target.value)} className={cn(inputClass, "w-full")}>
                  <option value="">Select owner…</option>
                  {employees.filter((e) => !hasLeft(e) || e.id === ownerId).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium">Cycle</label>
                <select value={cycleId ?? ""} onChange={(e) => setCycleId(e.target.value)} className={cn(inputClass, "w-full")}>
                  <option value="">— None —</option>
                  {cycles.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium">Confidence</label>
                <select value={confidence} onChange={(e) => setConfidence(e.target.value as PerformanceConfidence)} className={cn(inputClass, "w-full")}>
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                </select>
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-medium">Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value as PerformanceObjectiveStatus)} className={cn(inputClass, "w-full sm:w-56")}>
                <option value="ON_TRACK">On track</option>
                <option value="AT_RISK">At risk</option>
                <option value="OFF_TRACK">Off track</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[13px] font-medium">Key results</label>
                <Button variant="outline" size="sm" className="gap-1" onClick={addKr}><Plus className="h-3.5 w-3.5" /> Add key result</Button>
              </div>
              <div className="space-y-2">
                {keyResults.map((kr, i) => (
                  <div key={i} className="grid grid-cols-[1fr_90px_90px_70px_32px] items-center gap-2">
                    <input
                      value={kr.title ?? ""}
                      onChange={(e) => updateKr(i, { title: e.target.value })}
                      placeholder="Key result"
                      className={inputClass}
                    />
                    <input
                      type="number"
                      value={kr.currentValue ?? 0}
                      onChange={(e) => updateKr(i, { currentValue: Number(e.target.value) })}
                      placeholder="Current"
                      className={inputClass}
                    />
                    <input
                      type="number"
                      value={kr.targetValue ?? 0}
                      onChange={(e) => updateKr(i, { targetValue: Number(e.target.value) })}
                      placeholder="Target"
                      className={inputClass}
                    />
                    <input
                      value={kr.unit ?? ""}
                      onChange={(e) => updateKr(i, { unit: e.target.value })}
                      placeholder="Unit"
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() => removeKr(i)}
                      className="flex h-9 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-destructive"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </OrbitaDialogBody>
        <OrbitaDialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving} className="gap-1.5"><Check className="h-4 w-4" /> {isNew ? "Create" : "Save changes"}</Button>
        </OrbitaDialogFooter>
      </OrbitaDialogContent>
    </OrbitaDialog>
  );
}

/* ------------------------------------------------------------------ */
/*  1:1s                                                                */
/* ------------------------------------------------------------------ */

function OneOnOnesList() {
  const { items: meetings, isLoading, update } = useOneOnOnes();
  const myEmployeeId = useUser()?.employeeId;
  // On your own screen a 1:1 is about the other person, whichever side booked it.
  const other = (m: OneOnOne) =>
    myEmployeeId && m.attendeeId === myEmployeeId
      ? { name: m.organizerName, role: m.organizerRole ?? "Manager" }
      : { name: m.attendeeName, role: m.attendeeRole ?? "Team member" };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  const now = Date.now();
  const upcoming = [...meetings]
    .filter((m) => m.status === "SCHEDULED")
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  const thisWeek = upcoming.filter((m) => {
    const t = new Date(m.scheduledAt).getTime();
    return t >= now && t <= now + 7 * 24 * 60 * 60 * 1000;
  });
  const overdue = upcoming.filter((m) => new Date(m.scheduledAt).getTime() < now);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" className="gap-1.5" onClick={() => openActionById("create-one-on-one")}>
          <CalendarDays className="h-4 w-4" /> Schedule 1:1
        </Button>
      </div>

      {meetings.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No 1:1s scheduled"
          description="Schedule a 1:1 to start tracking agendas and notes with your team."
          primaryLabel="Schedule 1:1"
          primaryAction={() => openActionById("create-one-on-one")}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            {meetings
              .slice()
              .sort((a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime())
              .map((m: OneOnOne) => (
                <Card key={m.id}>
                  <CardHeader className="flex-row items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <EmployeeAvatar name={other(m).name} size="md" />
                      <div>
                        <CardTitle className="text-[15px]">{other(m).name}</CardTitle>
                        <CardDescription className="text-[12px]">{other(m).role} · {m.durationMinutes} min</CardDescription>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-[13px] font-semibold text-foreground">{fmtDateTime(m.scheduledAt)}</p>
                      <Badge variant={ONE_ON_ONE_STATUS_VARIANT[m.status] ?? "secondary"} size="sm" className="mt-1">{m.status}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {m.agenda && (
                      <div>
                        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Agenda</p>
                        <p className="mt-1 text-[13px] text-foreground whitespace-pre-wrap">{m.agenda}</p>
                      </div>
                    )}
                    {m.notes && (
                      <div>
                        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Notes</p>
                        <p className="mt-1 text-[13px] text-muted-foreground whitespace-pre-wrap">{m.notes}</p>
                      </div>
                    )}
                    {(m.location || m.meetingLink) && (
                      <p className="text-[12px] text-muted-foreground">{[m.location, m.meetingLink].filter(Boolean).join(" · ")}</p>
                    )}
                  </CardContent>
                  <CardFooter className="justify-end border-t border-border/60">
                    {m.status === "SCHEDULED" && new Date(m.scheduledAt).getTime() > now && (
                      <span className="mr-auto text-[12px] text-muted-foreground">You can mark it complete after the meeting.</span>
                    )}
                    {m.status === "SCHEDULED" && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="gap-1.5 text-[13px]"
                          onClick={() => openEditSheet("reschedule-one-on-one", m.id, "oneOnOnes", { title: `1:1 with ${other(m).name}` })}
                        >
                          <Pencil className="h-3.5 w-3.5" /> Change
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-[13px] text-destructive hover:text-destructive"
                          onClick={() => openConfirm({
                            title: `Cancel your 1:1 with ${other(m).name}?`,
                            description: "They will be told it's off.",
                            tone: "destructive",
                            confirmLabel: "Cancel 1:1",
                            onConfirm: () => void update(m.id, { status: "CANCELLED" }).catch(() => undefined),
                          })}
                        >
                          Cancel
                        </Button>
                      </>
                    )}
                    {m.status === "SCHEDULED" && new Date(m.scheduledAt).getTime() <= now && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5 text-[13px]"
                        // useCrud shows the success and error toasts.
                        onClick={() => update(m.id, { status: "COMPLETED" }).catch(() => null)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Mark complete
                      </Button>
                    )}
                  </CardFooter>
                </Card>
              ))}
          </div>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-[15px]">This week</CardTitle>
                <CardDescription>{thisWeek.length} scheduled</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {thisWeek.length === 0 ? (
                  <p className="text-[13px] text-muted-foreground">Nothing scheduled this week.</p>
                ) : (
                  thisWeek.map((m) => (
                    <div key={m.id} className="flex items-center gap-3 rounded-lg border border-border p-2.5">
                      <EmployeeAvatar name={other(m).name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-foreground">{other(m).name}</p>
                        <p className="truncate text-[12px] text-muted-foreground">{other(m).role}</p>
                      </div>
                      <span className="text-[12px] tabular-nums text-muted-foreground">{fmtDateTime(m.scheduledAt)}</span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {overdue.length > 0 && (
              <Card className="border-warning/30">
                <CardHeader>
                  <CardTitle className="text-[15px]">Needs follow-up</CardTitle>
                  <CardDescription>{overdue.length} past due, still scheduled</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {overdue.map((m) => (
                    <div key={m.id} className="flex items-center gap-3 rounded-lg border border-warning/30 bg-warning/5 p-2.5">
                      <EmployeeAvatar name={other(m).name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-foreground">{other(m).name}</p>
                        <p className="truncate text-[12px] text-muted-foreground">Was {fmtDateTime(m.scheduledAt)}</p>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Calibration — 9-box grid                                           */
/* ------------------------------------------------------------------ */

function cellLabel(potential: PerformanceBoxRating, performance: PerformanceBoxRating) {
  if (potential === "HIGH" && performance === "HIGH") return "Stars";
  if (potential === "HIGH" && performance === "CORE") return "Future leaders";
  if (potential === "HIGH" && performance === "LOW") return "Enigma";
  if (potential === "CORE" && performance === "HIGH") return "Core performers";
  if (potential === "CORE" && performance === "CORE") return "Core players";
  if (potential === "CORE" && performance === "LOW") return "Inconsistent";
  if (potential === "LOW" && performance === "HIGH") return "Experts";
  if (potential === "LOW" && performance === "CORE") return "Trusted pros";
  return "Underperformers";
}

function cellTone(potential: PerformanceBoxRating, performance: PerformanceBoxRating) {
  const idx = (r: PerformanceBoxRating) => (r === "LOW" ? 1 : r === "CORE" ? 2 : 3);
  const score = idx(potential) * idx(performance);
  if (score >= 8) return "bg-primary/10 ring-primary/20";
  if (score >= 5) return "bg-info/10 ring-info/15";
  if (score >= 3) return "bg-warning/10 ring-warning/20";
  return "bg-destructive/10 ring-destructive/20";
}

function CalibrationView({ cycles }: { cycles: PerformanceCycle[] }) {
  const [cycleId, setCycleId] = React.useState<string>("");
  React.useEffect(() => {
    if (!cycleId && cycles.length > 0) {
      setCycleId(cycles.find((c) => c.status === "ACTIVE")?.id ?? cycles[0].id);
    }
  }, [cycles, cycleId]);

  const { board, isLoading } = useCalibrationBoard(cycleId || undefined);
  const setRating = useSetCalibrationRating(cycleId || undefined);
  const canRate = useCan("performance", "edit");
  const [editingEmployeeId, setEditingEmployeeId] = React.useState<string | null>(null);

  const potentialLevels: PerformanceBoxRating[] = ["HIGH", "CORE", "LOW"];
  const perfLevels: PerformanceBoxRating[] = ["LOW", "CORE", "HIGH"];
  const entries = board?.entries ?? [];
  const cellFor = (p: PerformanceBoxRating, perf: PerformanceBoxRating) => entries.filter((e) => e.potentialRating === p && e.performanceRating === perf);

  const distribution = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of entries) {
      const label = cellLabel(e.potentialRating, e.performanceRating);
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [entries]);

  const editingEntry = entries.find((e) => e.employeeId === editingEmployeeId) ?? null;

  if (cycles.length === 0) {
    return <EmptyState icon={Sparkles} title="No cycles yet" description="Create a review cycle first — calibration ratings are scoped to a cycle." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-end gap-2">
        <span className="text-[13px] text-muted-foreground">Cycle</span>
        <Select value={cycleId} onValueChange={setCycleId}>
          <SelectTrigger className="h-9 w-[220px]"><SelectValue placeholder="Select cycle" /></SelectTrigger>
          <SelectContent>
            {cycles.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
        </div>
      ) : entries.length === 0 ? (
        <EmptyState icon={Sparkles} title="No scored reviews in this cycle" description="Calibration ratings appear once employees have completed reviews with scores in this cycle." />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle>9-box calibration matrix</CardTitle>
                <CardDescription>Performance × Potential · {entries.length} employees mapped</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <div className="min-w-[640px]">
                    <div className="grid grid-cols-[80px_1fr_1fr_1fr] gap-2">
                      <div />
                      {perfLevels.map((perf) => (
                        <div key={perf} className="pb-2 text-center text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                          {BOX_LABEL[perf]} performance
                        </div>
                      ))}
                    </div>
                    {potentialLevels.map((pot) => (
                      <div key={pot} className="grid grid-cols-[80px_1fr_1fr_1fr] gap-2 pb-2">
                        <div className="flex items-center justify-center">
                          <span className="rotate-180 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground [writing-mode:vertical-rl]">
                            {BOX_LABEL[pot]} potential
                          </span>
                        </div>
                        {perfLevels.map((perf) => {
                          const cell = cellFor(pot, perf);
                          return (
                            <div key={perf} className={cn("relative min-h-[130px] rounded-xl border border-border p-3 ring-1 transition-colors hover:ring-2", cellTone(pot, perf))}>
                              <div className="flex items-start justify-between">
                                <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{cellLabel(pot, perf)}</span>
                                <Badge variant="secondary" size="sm">{cell.length}</Badge>
                              </div>
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {cell.length === 0 ? (
                                  <span className="text-[12px] text-muted-foreground/70">—</span>
                                ) : (
                                  cell.map((e) => (
                                    <button
                                      key={e.employeeId}
                                      onClick={() => setEditingEmployeeId(e.employeeId)}
                                      className="flex items-center gap-1.5 rounded-full bg-card px-1.5 py-0.5 ring-1 ring-border hover:ring-primary/40"
                                      title={`${e.employeeName} · ${e.avgScore?.toFixed(1) ?? "—"}`}
                                    >
                                      <EmployeeAvatar name={e.employeeName} size="xs" />
                                      <span className="text-[11px] font-medium text-foreground">{e.employeeName.split(" ")[0]}</span>
                                      <span className="text-[10px] tabular-nums text-muted-foreground">{e.avgScore?.toFixed(1) ?? "—"}</span>
                                    </button>
                                  ))
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-[15px]">Distribution</CardTitle>
                <CardDescription>Calibration outcomes for this cycle</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {distribution.map(([label, count]) => (
                  <div key={label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="text-foreground">{label}</span>
                      <span className="font-semibold tabular-nums text-foreground">{count}</span>
                    </div>
                    <ProgressBar value={(count / entries.length) * 100} tone="primary" />
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {board && board.departmentAverages.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Department score distribution</CardTitle>
                <CardDescription>Avg review score by department for this cycle</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[240px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={board.departmentAverages} margin={{ left: -20, right: 8, top: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="department" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                      <YAxis domain={[0, 5]} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                      <Tooltip cursor={{ fill: "var(--muted)", opacity: 0.4 }} contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }} />
                      <Bar dataKey="avgScore" radius={[6, 6, 0, 0]} maxBarSize={56}>
                        {board.departmentAverages.map((_, i) => (
                          <Cell key={i} fill="var(--chart-1)" />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {editingEntry && (
        <CalibrationRatingDialog
          entry={editingEntry}
          onClose={() => setEditingEmployeeId(null)}
          onSave={(patch) => setRating.mutate({ employeeId: editingEntry.employeeId, ...patch }, { onSuccess: () => setEditingEmployeeId(null) })}
          saving={setRating.isPending}
          readOnly={!canRate}
        />
      )}
    </div>
  );
}

function CalibrationRatingDialog({
  entry,
  onClose,
  onSave,
  saving,
  readOnly,
}: {
  entry: { employeeId: string; employeeName: string; performanceRating: PerformanceBoxRating; potentialRating: PerformanceBoxRating; notes?: string | null; avgScore: number | null };
  onClose: () => void;
  onSave: (patch: { performanceRating: PerformanceBoxRating; potentialRating: PerformanceBoxRating; notes: string }) => void;
  saving: boolean;
  /** Ratings are set with `performance:edit`; anyone else only reads them. */
  readOnly: boolean;
}) {
  const [performanceRating, setPerformanceRating] = React.useState(entry.performanceRating);
  const [potentialRating, setPotentialRating] = React.useState(entry.potentialRating);
  const [notes, setNotes] = React.useState(entry.notes ?? "");

  return (
    <OrbitaDialog open onOpenChange={(v) => !v && onClose()}>
      <OrbitaDialogContent size="sm">
        <OrbitaDialogHeader title={entry.employeeName} description={`Avg review score: ${entry.avgScore?.toFixed(1) ?? "—"}`} icon={<Sparkles className="h-5 w-5" />} />
        <OrbitaDialogBody>
          <div className="grid grid-cols-1 gap-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium">Performance</label>
                <select disabled={readOnly} value={performanceRating} onChange={(e) => setPerformanceRating(e.target.value as PerformanceBoxRating)} className={cn(inputClass, "w-full")}>
                  <option value="LOW">Low</option>
                  <option value="CORE">Core</option>
                  <option value="HIGH">High</option>
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium">Potential</label>
                <select disabled={readOnly} value={potentialRating} onChange={(e) => setPotentialRating(e.target.value as PerformanceBoxRating)} className={cn(inputClass, "w-full")}>
                  <option value="LOW">Low</option>
                  <option value="CORE">Core</option>
                  <option value="HIGH">High</option>
                </select>
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-medium">Notes</label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} readOnly={readOnly} placeholder={readOnly ? "No notes" : "Calibration notes…"} />
            </div>
          </div>
        </OrbitaDialogBody>
        <OrbitaDialogFooter>
          <Button variant="outline" onClick={onClose}>{readOnly ? "Close" : "Cancel"}</Button>
          {!readOnly && (
            <Button disabled={saving} className="gap-1.5" onClick={() => onSave({ performanceRating, potentialRating, notes })}>
              <Check className="h-4 w-4" /> Save
            </Button>
          )}
        </OrbitaDialogFooter>
      </OrbitaDialogContent>
    </OrbitaDialog>
  );
}

/* ------------------------------------------------------------------ */
/*  Templates                                                          */
/* ------------------------------------------------------------------ */

function TemplatesManager({ onClose }: { onClose: () => void }) {
  const { items: templates, isLoading, remove } = usePerformanceTemplates();
  const canDelete = useCan("performance", "delete");
  const [editing, setEditing] = React.useState<PerformanceReviewTemplate | null>(null);
  const [creating, setCreating] = React.useState(false);

  return (
    <OrbitaDialog open onOpenChange={(v) => !v && onClose()}>
      <OrbitaDialogContent size="lg">
        <OrbitaDialogHeader title="Review templates" description="Reusable question sets you can attach to a review" icon={<FileText className="h-5 w-5" />} />
        <OrbitaDialogBody>
          <div className="flex justify-end pb-2">
            <Button size="sm" className="gap-1.5" onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> New template</Button>
          </div>
          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading templates…</p>
          ) : templates.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              No templates yet — create one to standardize how reviews are scored.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {templates.map((t) => (
                <div key={t.id} className="rounded-xl border border-border p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-foreground">{t.name}</p>
                        {t.isDefault && <Badge variant="secondary" size="sm">Default</Badge>}
                      </div>
                      <p className="text-[12px] text-muted-foreground line-clamp-2">{t.description || "No description"}</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">{t.questions.length} questions · {t.reviewCount} reviews using it</p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-1">
                    <Button variant="outline" size="sm" className="gap-1 text-[13px]" onClick={() => setEditing(t)}>
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                    {canDelete && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="ml-auto gap-1 text-[13px] text-destructive hover:text-destructive"
                        onClick={() =>
                          openConfirm({
                            title: `Delete "${t.name}"?`,
                            description: t.reviewCount > 0 ? `${t.reviewCount} review(s) reference this template.` : "This can't be undone.",
                            tone: "destructive",
                            confirmLabel: "Delete",
                            onConfirm: () => remove(t.id).catch(() => undefined),
                          })
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </OrbitaDialogBody>
        <OrbitaDialogFooter>
          <Button variant="outline" onClick={onClose}>Close</Button>
        </OrbitaDialogFooter>
      </OrbitaDialogContent>

      {(editing || creating) && (
        <TemplateEditor template={editing} isNew={creating} onClose={() => { setEditing(null); setCreating(false); }} />
      )}
    </OrbitaDialog>
  );
}

function TemplateEditor({ template, isNew, onClose }: { template: PerformanceReviewTemplate | null; isNew: boolean; onClose: () => void }) {
  const { create, update } = usePerformanceTemplates();
  const [name, setName] = React.useState(template?.name ?? "");
  const [description, setDescription] = React.useState(template?.description ?? "");
  const [type, setType] = React.useState(template?.type ?? "MANAGER");
  const [isDefault, setIsDefault] = React.useState(template?.isDefault ?? false);
  const [questions, setQuestions] = React.useState<PerformanceReviewTemplateQuestion[]>(
    template?.questions?.length ? template.questions : [{ id: crypto.randomUUID(), label: "", kind: "rating" }],
  );
  const [saving, setSaving] = React.useState(false);

  const updateQ = (i: number, patch: Partial<PerformanceReviewTemplateQuestion>) =>
    setQuestions((prev) => prev.map((q, idx) => (idx === i ? { ...q, ...patch } : q)));
  const removeQ = (i: number) => setQuestions((prev) => prev.filter((_, idx) => idx !== i));
  const addQ = () => setQuestions((prev) => [...prev, { id: crypto.randomUUID(), label: "", kind: "rating" }]);

  const handleSave = async () => {
    if (!name.trim()) return toast.error("Name is required");
    setSaving(true);
    try {
      const payload = { name: name.trim(), description: description.trim() || undefined, type, isDefault, questions: questions.filter((q) => q.label.trim()) };
      if (isNew) await create(payload);
      else if (template) await update(template.id, payload);
      onClose();
    } catch {
      /* surfaced via toast */
    } finally {
      setSaving(false);
    }
  };

  return (
    <OrbitaDialog open onOpenChange={(v) => !v && onClose()}>
      <OrbitaDialogContent size="lg">
        <OrbitaDialogHeader title={isNew ? "New template" : `Edit ${template?.name}`} icon={<FileText className="h-5 w-5" />} />
        <OrbitaDialogBody>
          <div className="grid grid-cols-1 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-medium">Name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Manager review — standard" className={inputClass} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-medium">Description</label>
              <input value={description ?? ""} onChange={(e) => setDescription(e.target.value)} className={inputClass} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium">Review type</label>
                <select value={type} onChange={(e) => setType(e.target.value as ReviewType)} className={cn(inputClass, "w-full")}>
                  <option value="SELF">Self</option>
                  <option value="MANAGER">Manager</option>
                  <option value="PEER">Peer</option>
                  <option value="THREE_SIXTY">360°</option>
                </select>
              </div>
              <label className="flex items-center gap-2 self-end pb-2 text-[13px]">
                <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} className="h-4 w-4 rounded border-input" />
                Default template
              </label>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[13px] font-medium">Questions</label>
                <Button variant="outline" size="sm" className="gap-1" onClick={addQ}><Plus className="h-3.5 w-3.5" /> Add question</Button>
              </div>
              {questions.map((q, i) => (
                <div key={q.id} className="grid grid-cols-[1fr_110px_32px] items-center gap-2">
                  <input value={q.label} onChange={(e) => updateQ(i, { label: e.target.value })} placeholder="Question" className={inputClass} />
                  <select value={q.kind} onChange={(e) => updateQ(i, { kind: e.target.value as PerformanceReviewTemplateQuestion["kind"] })} className={cn(inputClass, "w-full")}>
                    <option value="rating">Rating</option>
                    <option value="text">Text</option>
                  </select>
                  <button type="button" onClick={() => removeQ(i)} className="flex h-9 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-destructive">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </OrbitaDialogBody>
        <OrbitaDialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving} className="gap-1.5"><Check className="h-4 w-4" /> {isNew ? "Create" : "Save changes"}</Button>
        </OrbitaDialogFooter>
      </OrbitaDialogContent>
    </OrbitaDialog>
  );
}
