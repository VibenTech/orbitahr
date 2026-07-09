"use client";

import * as React from "react";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Avatar, AvatarGroup } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import type { Column } from "@/components/shared/data-table";
import { cn } from "@/lib/utils";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  BarChart,
  Bar,
  Cell,
} from "recharts";
import {
  TrendingUp,
  Plus,
  Download,
  FileText,
  Star,
  Target,
  Users,
  CheckCircle2,
  Clock,
  CalendarClock,
  Sparkles,
  ArrowRight,
  MessageSquare,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { EntityRowActions, RowActions, RowActionPresets } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { usePerformance } from "@/hooks/use-entities";
import type { PerformanceReview } from "@/types";

/* ------------------------------------------------------------------ */
/*  Display helpers                                                    */
/* ------------------------------------------------------------------ */

const REVIEW_TYPE_VARIANT: Record<string, "default" | "info" | "warning"> = {
  annual: "default",
  quarterly: "info",
  "mid-year": "warning",
  midyear: "warning",
  manager: "default",
  "360": "info",
  self: "warning",
};

const REVIEW_TYPE_LABEL: Record<string, string> = {
  annual: "Annual",
  quarterly: "Quarterly",
  "mid-year": "Mid-year",
  midyear: "Mid-year",
  manager: "Manager",
  "360": "360°",
  self: "Self",
};

const REVIEW_STATUS_VARIANT: Record<string, "secondary" | "warning" | "info" | "success"> = {
  "not-started": "secondary",
  "in-progress": "warning",
  inprogress: "warning",
  submitted: "info",
  completed: "success",
  // Production enum (ReviewAssignmentStatus)
  PENDING: "secondary",
  IN_PROGRESS: "warning",
  SUBMITTED: "success",
};

const REVIEW_STATUS_LABEL: Record<string, string> = {
  "not-started": "Not started",
  "in-progress": "In progress",
  inprogress: "In progress",
  submitted: "Submitted",
  completed: "Completed",
  // Production enum (ReviewAssignmentStatus)
  PENDING: "Pending",
  IN_PROGRESS: "In progress",
  SUBMITTED: "Submitted",
};

// Normalize legacy status strings to production ReviewAssignmentStatus enum
const PROD_STATUS: Record<string, string> = {
  "not-started": "PENDING",
  "in-progress": "IN_PROGRESS",
  inprogress: "IN_PROGRESS",
  submitted: "SUBMITTED",
  completed: "SUBMITTED",
};

// Production ReviewerRelationship enum + mapping from legacy `type` values
const RELATIONSHIP_VARIANT: Record<string, "secondary" | "primary" | "info" | "warning"> = {
  SELF: "secondary",
  MANAGER: "primary",
  PEER: "info",
  DIRECT_REPORT: "warning",
};

const RELATIONSHIP_LABEL: Record<string, string> = {
  SELF: "Self",
  MANAGER: "Manager",
  PEER: "Peer",
  DIRECT_REPORT: "Direct report",
};

const LEGACY_TYPE_TO_RELATIONSHIP: Record<string, string> = {
  self: "SELF",
  manager: "MANAGER",
  "360": "PEER",
  peer: "PEER",
  "direct-report": "DIRECT_REPORT",
};

function normalizeStatus(s?: string): string {
  if (!s) return "PENDING";
  if (PROD_STATUS[s]) return PROD_STATUS[s];
  if (REVIEW_STATUS_VARIANT[s] !== undefined) return s; // already production enum
  return s;
}

function normalizeRelationship(r?: string, legacyType?: string): string {
  if (r && RELATIONSHIP_LABEL[r]) return r;
  if (r) return r;
  if (legacyType) {
    const mapped = LEGACY_TYPE_TO_RELATIONSHIP[legacyType.toLowerCase()];
    if (mapped) return mapped;
  }
  return "MANAGER";
}

function getTypeMeta(t: string) {
  const key = t?.toLowerCase();
  return {
    variant: REVIEW_TYPE_VARIANT[key] ?? "default",
    label: REVIEW_TYPE_LABEL[key] ?? t,
  };
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
};

/* ------------------------------------------------------------------ */
/*  Reference data (not backed by PerformanceReview CRUD)              */
/* ------------------------------------------------------------------ */

type Confidence = "High" | "Medium" | "Low";

interface Okr {
  id: string;
  team: string;
  objective: string;
  owner: string;
  krs: number;
  progress: number;
  confidence: Confidence;
}

const OKRS: Okr[] = [
  { id: "OKR-1", team: "Engineering", objective: "Ship v3 platform with sub-200ms p95 latency", owner: "Sarah Chen", krs: 4, progress: 78, confidence: "High" },
  { id: "OKR-2", team: "Engineering", objective: "Reduce open critical bugs to <5", owner: "Diego Torres", krs: 3, progress: 64, confidence: "Medium" },
  { id: "OKR-3", team: "Sales", objective: "Reach $4.2M ARR by Q2 close", owner: "Marcus Reid", krs: 5, progress: 72, confidence: "High" },
  { id: "OKR-4", team: "Sales", objective: "Expand 12 enterprise accounts to multi-product", owner: "James Okafor", krs: 3, progress: 41, confidence: "Low" },
  { id: "OKR-5", team: "People", objective: "Lift engagement score to 86", owner: "Priya Patel", krs: 4, progress: 88, confidence: "High" },
  { id: "OKR-6", team: "Design", objective: "Launch new design system v2", owner: "Emma Wilson", krs: 4, progress: 55, confidence: "Medium" },
  { id: "OKR-7", team: "Design", objective: "Reduce design QA cycle to <2 days", owner: "Aisha Khan", krs: 3, progress: 69, confidence: "Medium" },
  { id: "OKR-8", team: "Finance", objective: "Close monthly books in 4 business days", owner: "Lena Müller", krs: 3, progress: 82, confidence: "High" },
  { id: "OKR-9", team: "Operations", objective: "Open Berlin office by end of Q2", owner: "Maria Santos", krs: 5, progress: 47, confidence: "Medium" },
];

interface OneOnOne {
  id: string;
  withName: string;
  role: string;
  date: string;
  time: string;
  cadence: string;
  agenda: { text: string; done: boolean }[];
}

const ONE_ON_ONES: OneOnOne[] = [
  { id: "1:1-1", withName: "Sarah Chen", role: "VP Engineering", date: "Today", time: "15:30", cadence: "Weekly", agenda: [
    { text: "Review Q1 OKR progress", done: true },
    { text: "Hiring plan for Q2 (2 sr. eng)", done: false },
    { text: "Concern: api-gateway team burnout", done: false },
    { text: "Career conversation", done: false },
  ] },
  { id: "1:1-2", withName: "Priya Patel", role: "Head of People", date: "Tomorrow", time: "10:00", cadence: "Bi-weekly", agenda: [
    { text: "Engagement pulse results", done: true },
    { text: "Succession plan for Finance lead", done: false },
    { text: "Update on parental leave policy v2", done: false },
  ] },
  { id: "1:1-3", withName: "Marcus Reid", role: "Sales Lead", date: "Wed Apr 17", time: "11:00", cadence: "Weekly", agenda: [
    { text: "Pipeline review — top 5 deals", done: false },
    { text: "Onboarding plan for new SDRs", done: false },
    { text: "Compensation discussion", done: false },
  ] },
  { id: "1:1-4", withName: "Emma Wilson", role: "Design Lead", date: "Thu Apr 18", time: "14:00", cadence: "Weekly", agenda: [
    { text: "Design system v2 launch readiness", done: false },
    { text: "Junior designer mentorship", done: false },
  ] },
  { id: "1:1-5", withName: "Lena Müller", role: "Finance Lead", date: "Fri Apr 19", time: "09:30", cadence: "Bi-weekly", agenda: [
    { text: "April close timeline", done: true },
    { text: "Budget review for Q3 planning", done: false },
  ] },
];

interface NineBoxCell {
  performance: "Low" | "Core" | "High";
  potential: "Low" | "Core" | "High";
  employees: { name: string; score: number }[];
}

const NINE_BOX: NineBoxCell[] = [
  // Top row: High potential
  { performance: "Low", potential: "High", employees: [{ name: "Tom Walsh", score: 3.1 }] },
  { performance: "Core", potential: "High", employees: [{ name: "Aisha Khan", score: 3.8 }, { name: "James Okafor", score: 3.6 }] },
  { performance: "High", potential: "High", employees: [{ name: "Sarah Chen", score: 4.7 }, { name: "Diego Torres", score: 4.3 }, { name: "Priya Patel", score: 4.5 }] },
  // Middle row: Core potential
  { performance: "Low", potential: "Core", employees: [] },
  { performance: "Core", potential: "Core", employees: [{ name: "Raj Sharma", score: 3.9 }, { name: "Emma Wilson", score: 4.0 }] },
  { performance: "High", potential: "Core", employees: [{ name: "Lena Müller", score: 4.1 }, { name: "Hiroshi Tanaka", score: 4.0 }] },
  // Bottom row: Low potential
  { performance: "Low", potential: "Low", employees: [{ name: "Mark Davies", score: 2.9 }] },
  { performance: "Core", potential: "Low", employees: [{ name: "Maria Santos", score: 3.5 }] },
  { performance: "High", potential: "Low", employees: [{ name: "Carla Nunez", score: 4.4 }] },
];

interface Cycle {
  id: string;
  name: string;
  type: string;
  status: "Active" | "Scheduled" | "Closed";
  starts: string;
  ends: string;
  reviews: number;
  completion: number;
}

const CYCLES: Cycle[] = [
  { id: "CYC-Q1-26", name: "Q1 2026 Quarterly Review", type: "Quarterly", status: "Active", starts: "Mar 25, 2026", ends: "Apr 18, 2026", reviews: 86, completion: 72 },
  { id: "CYC-ANN-25", name: "Annual Review 2025", type: "Annual", status: "Active", starts: "Apr 1, 2026", ends: "May 30, 2026", reviews: 142, completion: 28 },
  { id: "CYC-MID-26", name: "Mid-year 2026 Review", type: "Mid-year", status: "Scheduled", starts: "Jun 15, 2026", ends: "Jul 15, 2026", reviews: 142, completion: 0 },
  { id: "CYC-Q4-25", name: "Q4 2025 Quarterly Review", type: "Quarterly", status: "Closed", starts: "Dec 26, 2025", ends: "Jan 16, 2026", reviews: 84, completion: 100 },
];

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const CONFIDENCE_VARIANT: Record<Confidence, "success" | "warning" | "destructive"> = {
  High: "success",
  Medium: "warning",
  Low: "destructive",
};

function ScoreStars({ value }: { value: number }) {
  if (!value) return <span className="text-[13px] text-muted-foreground">—</span>;
  return (
    <span className="inline-flex items-center gap-1">
      <span className="text-[13px] font-semibold tabular-nums text-foreground">{value.toFixed(1)}</span>
      <span className="inline-flex items-center">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star
            key={i}
            className={cn(
              "h-3 w-3",
              i <= Math.round(value)
                ? "fill-amber-400 text-amber-400"
                : "fill-muted text-muted",
            )}
          />
        ))}
      </span>
    </span>
  );
}

function ProgressBar({ value, tone = "primary" }: { value: number; tone?: "primary" | "success" | "warning" | "destructive" }) {
  const toneMap = {
    primary: "bg-primary",
    success: "bg-success",
    warning: "bg-warning",
    destructive: "bg-destructive",
  };
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
      <div
        className={cn("h-full rounded-full transition-all", toneMap[tone])}
        style={{ width: `${value}%` }}
      />
    </div>
  );
}

function progressTone(v: number) {
  if (v >= 70) return "success" as const;
  if (v >= 40) return "primary" as const;
  return "warning" as const;
}

/* ------------------------------------------------------------------ */
/*  Module                                                             */
/* ------------------------------------------------------------------ */

export function PerformanceModule() {
  const { items: reviews, isLoading } = usePerformance();

  const dueCount = reviews.filter((r) => r.status !== "completed").length;
  const completedCount = reviews.filter((r) => r.status === "completed").length;
  const scoredReviews = reviews.filter((r) => typeof r.score === "number" && r.score > 0);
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
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Templates — opened")}>
              <FileText className="h-4 w-4" /> Templates
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("performance")}>
              <Download className="h-4 w-4" /> Export
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-review")}>
              <Plus className="h-4 w-4" /> New review
            </Button>
          </React.Fragment>
        }
      />

      {/* KPI row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active Cycles" value="3" icon={CalendarClock} tone="primary" change={0} changeLabel="vs last qtr" trend={[2, 3, 3, 3, 3, 3]} />
        <StatCard label="Reviews Due" value={dueCount} icon={Clock} tone="warning" change={-12} changeLabel="vs last qtr" trend={[42, 38, 35, 32, 30, 28]} />
        <StatCard label="Completed (Qtr)" value={completedCount} icon={CheckCircle2} tone="success" change={8} changeLabel="vs last qtr" trend={[110, 118, 124, 130, 138, 142]} />
        <StatCard
          label="Avg Score"
          value={avgScore > 0 ? `${avgScore.toFixed(1)} / 5` : "—"}
          icon={Star}
          tone="info"
          change={3}
          changeLabel="vs last qtr"
          trend={[3.9, 4.0, 4.0, 4.1, 4.1, 4.2]}
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">Calibration bias</span>
              <Badge variant="success" dot>Within range</Badge>
            </div>
          }
        />
      </div>

      <Tabs defaultValue="reviews" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="reviews" className="gap-1.5"><Users className="h-4 w-4" /> Reviews</TabsTrigger>
          <TabsTrigger value="okrs" className="gap-1.5"><Target className="h-4 w-4" /> OKRs</TabsTrigger>
          <TabsTrigger value="11s" className="gap-1.5"><MessageSquare className="h-4 w-4" /> 1:1s</TabsTrigger>
          <TabsTrigger value="calibration" className="gap-1.5"><Sparkles className="h-4 w-4" /> Calibration</TabsTrigger>
          <TabsTrigger value="cycles" className="gap-1.5"><CalendarClock className="h-4 w-4" /> Cycles</TabsTrigger>
        </TabsList>

        {/* ---------------- Reviews ---------------- */}
        <TabsContent value="reviews">
          <ReviewsTable reviews={reviews} isLoading={isLoading} />
        </TabsContent>

        {/* ---------------- OKRs ---------------- */}
        <TabsContent value="okrs">
          <OkrsGrid />
        </TabsContent>

        {/* ---------------- 1:1s ---------------- */}
        <TabsContent value="11s">
          <OneOnOnesList />
        </TabsContent>

        {/* ---------------- Calibration ---------------- */}
        <TabsContent value="calibration">
          <CalibrationView />
        </TabsContent>

        {/* ---------------- Cycles ---------------- */}
        <TabsContent value="cycles">
          <CyclesList />
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/*  Reviews table                                                      */
/* ------------------------------------------------------------------ */

function ReviewsTable({ reviews, isLoading }: { reviews: PerformanceReview[]; isLoading: boolean }) {
  const columns: Column<PerformanceReview>[] = [
    {
      key: "employeeName",
      header: "Employee",
      sticky: true,
      width: "minmax(200px, 1.4fr)",
      sortValue: (r) => r.employeeName ?? "",
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.employeeName ?? "?"} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.employeeName ?? "—"}</p>
            <p className="truncate text-[11px] text-muted-foreground">{r.subjectUserId ?? r.employeeId ?? "—"}</p>
          </div>
        </div>
      ),
    },
    {
      key: "subjectUserId",
      header: "Subject ID",
      width: "120px",
      sortValue: (r) => r.subjectUserId ?? r.employeeId ?? "",
      cell: (r) => (
        <span className="font-mono text-[12px] text-muted-foreground">{r.subjectUserId ?? r.employeeId ?? "—"}</span>
      ),
    },
    {
      key: "reviewer",
      header: "Reviewer",
      width: "minmax(140px, 1fr)",
      sortValue: (r) => r.reviewer ?? "",
      cell: (r) => (
        <span className="text-[13px] text-foreground">{r.reviewer ?? "—"}</span>
      ),
    },
    {
      key: "reviewerUserId",
      header: "Reviewer ID",
      width: "120px",
      sortValue: (r) => r.reviewerUserId ?? "",
      cell: (r) => (
        <span className="font-mono text-[12px] text-muted-foreground">{r.reviewerUserId ?? "—"}</span>
      ),
    },
    {
      key: "cycle",
      header: "Cycle",
      width: "minmax(110px, 1fr)",
      sortValue: (r) => r.cycle ?? "",
      cell: (r) => <span className="text-[13px] text-foreground tabular-nums">{r.cycle ?? "—"}</span>,
    },
    {
      key: "cycleId",
      header: "Cycle ID",
      width: "110px",
      sortValue: (r) => r.cycleId ?? "",
      cell: (r) => (
        <span className="font-mono text-[12px] text-muted-foreground">{r.cycleId ?? "—"}</span>
      ),
    },
    {
      key: "type",
      header: "Type",
      width: "110px",
      sortValue: (r) => r.type ?? "",
      cell: (r) => {
        const meta = getTypeMeta(r.type ?? "");
        return <Badge variant={meta.variant}>{meta.label}</Badge>;
      },
    },
    {
      key: "relationship",
      header: "Relationship",
      width: "130px",
      sortValue: (r) => normalizeRelationship(r.relationship, r.type),
      cell: (r) => {
        const rel = normalizeRelationship(r.relationship, r.type);
        return (
          <Badge variant={RELATIONSHIP_VARIANT[rel] ?? "secondary"} size="sm">
            {RELATIONSHIP_LABEL[rel] ?? rel}
          </Badge>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      width: "130px",
      sortValue: (r) => normalizeStatus(r.status),
      cell: (r) => {
        const s = normalizeStatus(r.status);
        return <Badge variant={REVIEW_STATUS_VARIANT[s] ?? "secondary"} dot>{REVIEW_STATUS_LABEL[s] ?? s}</Badge>;
      },
    },
    {
      key: "score",
      header: "Score",
      width: "140px",
      align: "right",
      sortValue: (r) => r.score ?? 0,
      cell: (r) => <div className="flex justify-end"><ScoreStars value={r.score ?? 0} /></div>,
    },
    {
      key: "dueDate",
      header: "Due date",
      width: "120px",
      sortValue: (r) => r.dueDate ?? "",
      cell: (r) => <span className="text-[13px] tabular-nums text-muted-foreground">{r.dueDate ? fmtDate(r.dueDate) : "—"}</span>,
    },
    {
      key: "actions",
      header: "",
      width: "60px",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
          <EntityRowActions
            entity="performance"
            id={r.id}
            name={r.employeeName ?? r.subjectUserId ?? r.id}
            editActionId="create-review"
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

  if (reviews.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No performance reviews"
        description="Kick off a review cycle to start collecting feedback and scores."
        primaryLabel="New review"
        primaryAction={() => openActionById("create-review")}
      />
    );
  }

  return (
    <DataTable
      columns={columns}
      data={reviews}
      getRowId={(r) => r.id}
      searchKeys={["employeeName", "employeeId", "reviewer", "cycle", "type", "status"]}
      searchPlaceholder="Search reviews..."
      defaultSort={{ key: "dueDate", dir: "asc" }}
      pageSize={12}
      bulkActions={[
        { label: "Send reminder", icon: MessageSquare, onClick: (sel) => toast.success(`Reminders sent to ${sel.length}`) },
        { label: "Export", icon: Download, onClick: () => quickExport("reviews") },
      ]}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  OKRs grid grouped by team                                          */
/* ------------------------------------------------------------------ */

function OkrsGrid() {
  const teams = Array.from(new Set(OKRS.map((o) => o.team)));
  return (
    <div className="space-y-6">
      {teams.map((team) => {
        const items = OKRS.filter((o) => o.team === team);
        const avg = Math.round(items.reduce((s, o) => s + o.progress, 0) / items.length);
        return (
          <div key={team} className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-foreground">{team}</h3>
                <Badge variant="secondary">{items.length} objectives</Badge>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[13px] text-muted-foreground">Avg progress</span>
                <span className="text-[13px] font-semibold tabular-nums text-foreground">{avg}%</span>
                <div className="w-24">
                  <ProgressBar value={avg} tone={progressTone(avg)} />
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {items.map((o) => (
                <Card key={o.id} interactive>
                  <CardHeader className="flex-row items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{o.id}</p>
                      <CardTitle className="mt-1 text-[14px] leading-snug">{o.objective}</CardTitle>
                    </div>
                    <Badge variant={CONFIDENCE_VARIANT[o.confidence]} dot>
                      {o.confidence}
                    </Badge>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center justify-between text-[13px]">
                      <div className="flex items-center gap-2">
                        <Avatar name={o.owner} size="xs" />
                        <span className="font-medium text-foreground">{o.owner}</span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <Target className="h-3.5 w-3.5" />
                        <span className="tabular-nums">{o.krs} key results</span>
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="text-muted-foreground">Progress</span>
                        <span className="font-semibold tabular-nums text-foreground">{o.progress}%</span>
                      </div>
                      <ProgressBar value={o.progress} tone={progressTone(o.progress)} />
                    </div>
                  </CardContent>
                  <CardFooter className="justify-between">
                    <Button variant="ghost" size="sm" className="gap-1 text-[13px]" onClick={() => toast.success(`Opening OKR ${o.id}`)}>
                      Open OKR <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="outline" size="sm" className="gap-1 text-[13px]" onClick={() => toast.success("Check-in recorded")}>
                      Check-in
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  1:1s list                                                          */
/* ------------------------------------------------------------------ */

function OneOnOnesList() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        {ONE_ON_ONES.map((m) => {
          const doneCount = m.agenda.filter((a) => a.done).length;
          return (
            <Card key={m.id}>
              <CardHeader className="flex-row items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Avatar name={m.withName} size="md" />
                  <div>
                    <CardTitle className="text-[15px]">{m.withName}</CardTitle>
                    <CardDescription className="text-[12px]">{m.role} · {m.cadence} cadence</CardDescription>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[13px] font-semibold text-foreground">{m.date}</p>
                  <p className="text-[12px] text-muted-foreground tabular-nums">{m.time}</p>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex items-center justify-between border-b border-border pb-2 text-[12px]">
                  <span className="font-medium uppercase tracking-wide text-muted-foreground">Agenda</span>
                  <Badge variant="secondary" size="sm">
                    {doneCount} / {m.agenda.length} done
                  </Badge>
                </div>
                <ul className="space-y-1.5 pt-1">
                  {m.agenda.map((a, i) => (
                    <li key={i} className="flex items-start gap-2 text-[13px]">
                      <span
                        className={cn(
                          "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border",
                          a.done ? "border-success bg-success/15 text-success" : "border-border text-transparent",
                        )}
                      >
                        {a.done && <CheckCircle2 className="h-3 w-3" />}
                      </span>
                      <span className={cn(a.done ? "text-muted-foreground line-through" : "text-foreground")}>
                        {a.text}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter className="justify-between border-t border-border/60">
                <Button variant="ghost" size="sm" className="gap-1.5 text-[13px]" onClick={() => toast.success("Note added to 1:1")}>
                  <MessageSquare className="h-3.5 w-3.5" /> Add note
                </Button>
                <Button variant="outline" size="sm" className="gap-1.5 text-[13px]" onClick={() => toast.success(`Opening 1:1 with ${m.withName}`)}>
                  Open 1:1 <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-[15px]">This week</CardTitle>
            <CardDescription>5 scheduled · 2 with overdue actions</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              { name: "Sarah Chen", when: "Today 15:30", tone: "warning" as const, note: "Action item from last week pending" },
              { name: "Priya Patel", when: "Tomorrow 10:00", tone: "default" as const, note: "On track" },
              { name: "Marcus Reid", when: "Wed 11:00", tone: "warning" as const, note: "2 unread notes" },
              { name: "Emma Wilson", when: "Thu 14:00", tone: "default" as const, note: "On track" },
              { name: "Lena Müller", when: "Fri 09:30", tone: "default" as const, note: "On track" },
            ].map((s) => (
              <div key={s.name} className="flex items-center gap-3 rounded-lg border border-border p-2.5 transition-colors hover:bg-muted/40">
                <Avatar name={s.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-foreground">{s.name}</p>
                  <p className="truncate text-[12px] text-muted-foreground">{s.note}</p>
                </div>
                <span className="text-[12px] tabular-nums text-muted-foreground">{s.when}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-card to-card">
          <CardHeader className="flex-row items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-indigo-600 text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <CardTitle className="text-[14px]">AI coaching tips</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pt-0 text-[13px] text-muted-foreground">
            <p><span className="font-medium text-foreground">Sarah Chen</span> — surface the burnout signal from the api-gateway team pulse.</p>
            <p><span className="font-medium text-foreground">Marcus Reid</span> — review comp band before discussing the senior AE promotion.</p>
            <p><span className="font-medium text-foreground">Emma Wilson</span> — design system v2 launch is at risk; clarify scope.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Calibration — 9-box grid                                           */
/* ------------------------------------------------------------------ */

function CalibrationView() {
  const potentialLevels: ("Low" | "Core" | "High")[] = ["High", "Core", "Low"];
  const perfLevels: ("Low" | "Core" | "High")[] = ["Low", "Core", "High"];

  function cellFor(p: "Low" | "Core" | "High", perf: "Low" | "Core" | "High") {
    return NINE_BOX.find((c) => c.potential === p && c.performance === perf)!;
  }

  function cellTone(p: "Low" | "Core" | "High", perf: "Low" | "Core" | "High") {
    const score = (["Low", "Core", "High"].indexOf(p) + 1) * (["Low", "Core", "High"].indexOf(perf) + 1);
    if (score >= 8) return "bg-primary/10 ring-primary/20";
    if (score >= 5) return "bg-info/10 ring-info/15";
    if (score >= 3) return "bg-warning/10 ring-warning/20";
    return "bg-destructive/10 ring-destructive/20";
  }

  function cellLabel(p: "Low" | "Core" | "High", perf: "Low" | "Core" | "High") {
    if (p === "High" && perf === "High") return "Stars";
    if (p === "High" && perf === "Core") return "Future leaders";
    if (p === "High" && perf === "Low") return "Enigma";
    if (p === "Core" && perf === "High") return "Core performers";
    if (p === "Core" && perf === "Core") return "Core players";
    if (p === "Core" && perf === "Low") return "Inconsistent";
    if (p === "Low" && perf === "High") return "Experts";
    if (p === "Low" && perf === "Core") return "Trusted pros";
    return "Underperformers";
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        {/* The 9-box grid */}
        <Card className="lg:col-span-3">
          <CardHeader className="flex-row items-start justify-between">
            <div>
              <CardTitle>9-box calibration matrix</CardTitle>
              <CardDescription>Performance × Potential · 14 employees mapped</CardDescription>
            </div>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("AI calibration suggestions generated")}>
              <Sparkles className="h-3.5 w-3.5" /> Suggest calibration
            </Button>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <div className="min-w-[640px]">
                {/* Column headers (Performance) */}
                <div className="grid grid-cols-[80px_1fr_1fr_1fr] gap-2">
                  <div />
                  {perfLevels.map((perf) => (
                    <div key={perf} className="pb-2 text-center text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {perf} performance
                    </div>
                  ))}
                </div>
                {/* Rows (Potential) */}
                {potentialLevels.map((pot) => (
                  <div key={pot} className="grid grid-cols-[80px_1fr_1fr_1fr] gap-2 pb-2">
                    <div className="flex items-center justify-center">
                      <span className="rotate-180 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground [writing-mode:vertical-rl]">
                        {pot} potential
                      </span>
                    </div>
                    {perfLevels.map((perf) => {
                      const cell = cellFor(pot, perf);
                      return (
                        <div
                          key={perf}
                          className={cn(
                            "relative min-h-[130px] rounded-xl border border-border p-3 ring-1 transition-colors hover:ring-2",
                            cellTone(pot, perf),
                          )}
                        >
                          <div className="flex items-start justify-between">
                            <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                              {cellLabel(pot, perf)}
                            </span>
                            <Badge variant="secondary" size="sm">{cell.employees.length}</Badge>
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {cell.employees.length === 0 ? (
                              <span className="text-[12px] text-muted-foreground/70">—</span>
                            ) : (
                              cell.employees.map((e) => (
                                <div
                                  key={e.name}
                                  className="flex items-center gap-1.5 rounded-full bg-card px-1.5 py-0.5 ring-1 ring-border"
                                  title={`${e.name} · ${e.score.toFixed(1)}`}
                                >
                                  <Avatar name={e.name} size="xs" />
                                  <span className="text-[11px] font-medium text-foreground">{e.name.split(" ")[0]}</span>
                                  <span className="text-[10px] tabular-nums text-muted-foreground">{e.score.toFixed(1)}</span>
                                </div>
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

        {/* Side: distribution summary */}
        <Card>
          <CardHeader>
            <CardTitle className="text-[15px]">Distribution</CardTitle>
            <CardDescription>Calibration outcomes for this cycle</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              { label: "Stars (high / high)", count: 3, tone: "bg-primary" },
              { label: "Future leaders", count: 2, tone: "bg-info" },
              { label: "Core performers", count: 2, tone: "bg-success" },
              { label: "Core players", count: 2, tone: "bg-warning" },
              { label: "Underperformers", count: 1, tone: "bg-destructive" },
            ].map((d) => {
              const total = 14;
              return (
                <div key={d.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="text-foreground">{d.label}</span>
                    <span className="font-semibold tabular-nums text-foreground">{d.count}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div className={cn("h-full rounded-full", d.tone)} style={{ width: `${(d.count / total) * 100}%` }} />
                  </div>
                </div>
              );
            })}
            <div className="mt-4 rounded-lg border border-border p-3">
              <p className="text-[12px] text-muted-foreground">Calibration session</p>
              <p className="mt-0.5 text-[14px] font-semibold text-foreground">Apr 24 · 14:00</p>
              <p className="mt-1 text-[12px] text-muted-foreground">6 managers · 14 employees to review</p>
              <Button variant="subtle" size="sm" className="mt-2 w-full" onClick={() => toast.success("Joining calibration session")}>Join session</Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Manager score distribution</CardTitle>
          <CardDescription>Avg review score by team for Q1 2026</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[
                  { team: "Engineering", avg: 4.2, fill: "oklch(0.55 0.18 255)" },
                  { team: "Sales", avg: 3.9, fill: "oklch(0.62 0.15 150)" },
                  { team: "Design", avg: 4.1, fill: "oklch(0.74 0.16 75)" },
                  { team: "People", avg: 4.4, fill: "oklch(0.6 0.14 240)" },
                  { team: "Finance", avg: 4.0, fill: "oklch(0.6 0.14 280)" },
                  { team: "Operations", avg: 3.7, fill: "oklch(0.7 0.15 200)" },
                ]}
                margin={{ left: -20, right: 8, top: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="team" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <YAxis domain={[0, 5]} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                  contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                />
                <Bar dataKey="avg" radius={[6, 6, 0, 0]} maxBarSize={56}>
                  {[...Array(6)].map((_, i) => (
                    <Cell key={i} fill={["oklch(0.55 0.18 255)", "oklch(0.62 0.15 150)", "oklch(0.74 0.16 75)", "oklch(0.6 0.14 240)", "oklch(0.6 0.14 280)", "oklch(0.7 0.15 200)"][i]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Cycles list                                                        */
/* ------------------------------------------------------------------ */

function CyclesList() {
  return (
    <div className="space-y-4">
      {CYCLES.map((c) => {
        const statusVariant =
          c.status === "Active" ? "success" : c.status === "Scheduled" ? "info" : "secondary";
        return (
          <Card key={c.id}>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
                  <CalendarClock className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-[15px]">{c.name}</CardTitle>
                    <Badge variant={statusVariant} dot>{c.status}</Badge>
                  </div>
                  <CardDescription className="mt-0.5 text-[12px] tabular-nums">{c.starts} → {c.ends}</CardDescription>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={getTypeMeta(c.type).variant}>{getTypeMeta(c.type).label}</Badge>
                <RowActions items={RowActionPresets.generic(c.name)} />
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <p className="text-[12px] text-muted-foreground">Reviews</p>
                  <p className="text-[15px] font-semibold tabular-nums text-foreground">{c.reviews}</p>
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
        );
      })}
    </div>
  );
}
