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
  Video,
  Plus,
  Download,
  LayoutTemplate,
  CalendarDays,
  Star,
  Eye,
  ChevronRight,
  Clock,
  Users,
  CheckCircle2,
  AlertCircle,
  Video as VideoIcon,
  Mic,
  Code2,
  Smile,
  FileText,
  Link2,
  CircleDot,
  ListChecks,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { RowActions, RowActionPresets, EntityRowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { useInterviews } from "@/hooks/use-entities";
import type { Interview, InterviewStatus } from "@/types";

/* ------------------------------------------------------------------ */
/*  Types + dummy data                                                 */
/* ------------------------------------------------------------------ */

type FeedbackStatus = "Pending" | "Submitted" | "Overdue";

interface FeedbackRow {
  id: string;
  candidate: string;
  role: string;
  interviewer: string;
  date: string;
  rating: number; // 0–5
  status: FeedbackStatus;
}

interface InterviewPanel {
  id: string;
  name: string;
  stage: string;
  members: string[];
  rubric: string;
  tone: "primary" | "info" | "success" | "warning" | "destructive";
  scheduled: number;
  icon: LucideIcon;
}

interface RubricTemplate {
  id: string;
  name: string;
  type: string;
  stages: number;
  lastUsed: string;
  uses: number;
  criteria: string[];
  tone: "primary" | "info" | "success" | "warning" | "destructive";
}

const INTERVIEW_TYPE_LABEL: Record<string, string> = {
  technical: "Tech",
  tech: "Tech",
  cultural: "Cultural",
  "system-design": "System",
  system: "System",
  panel: "Panel",
  screening: "Screening",
  portfolio: "Portfolio",
};

const INTERVIEW_STATUS_LABEL: Record<InterviewStatus, string> = {
  SCHEDULED: "Scheduled",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  NO_SHOW: "No-show",
};

function fmtDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function todayIso(): string {
  return new Date().toISOString().split("T")[0];
}

function isThisWeek(iso: string): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return false;
  const now = Date.now();
  const diff = Math.abs(d.getTime() - now);
  return diff <= 7 * 86400000;
}

const WEEK_DAYS = ["Mon 14", "Tue 15", "Wed 16", "Thu 17", "Fri 18"];
const WEEK_SLOTS = ["09:00", "11:00", "13:00", "15:00", "17:00"];

interface WeekCell {
  day: string;
  slot: string;
  candidate?: string;
  type?: string;
}
const WEEK_GRID: WeekCell[] = [
  { day: "Mon 14", slot: "09:00" },
  { day: "Tue 15", slot: "11:00", candidate: "Eli Brooks", type: "cultural" },
  { day: "Wed 16", slot: "13:00", candidate: "Mara Velez", type: "panel" },
  { day: "Thu 17", slot: "15:00", candidate: "Jonah Park", type: "technical" },
  { day: "Fri 18", slot: "17:00", candidate: "Nadia Rahman", type: "system-design" },
  { day: "Tue 15", slot: "09:00", candidate: "Felix Adler", type: "cultural" },
  { day: "Wed 16", slot: "15:00", candidate: "Sana Iqbal", type: "panel" },
  { day: "Thu 17", slot: "11:00", candidate: "Owen Pierce", type: "technical" },
];

const FEEDBACK_ROWS: FeedbackRow[] = [
  { id: "FB-308", candidate: "Eli Brooks", role: "Product Designer", interviewer: "Emma Wilson", date: "Today · 09:30", rating: 0, status: "Pending" },
  { id: "FB-307", candidate: "Theo Nakamura", role: "Frontend Engineer", interviewer: "Diego Torres", date: "Yesterday · 14:00", rating: 0, status: "Overdue" },
  { id: "FB-306", candidate: "Ines Costa", role: "Sr. Backend Engineer", interviewer: "Sarah Chen", date: "Yesterday · 11:00", rating: 0, status: "Pending" },
  { id: "FB-305", candidate: "Owen Pierce", role: "Data Scientist", interviewer: "Raj Sharma", date: "Apr 10 · 16:00", rating: 4.5, status: "Submitted" },
  { id: "FB-304", candidate: "Diego Marín", role: "Account Executive", interviewer: "James Okafor", date: "Apr 9 · 13:30", rating: 4, status: "Submitted" },
  { id: "FB-303", candidate: "Lena Brandt", role: "Frontend Engineer", interviewer: "Diego Torres", date: "Apr 8 · 10:00", rating: 3.5, status: "Submitted" },
  { id: "FB-302", candidate: "Yara Haddad", role: "Account Executive", interviewer: "Alex Morgan", date: "Apr 5 · 15:00", rating: 0, status: "Overdue" },
  { id: "FB-301", candidate: "Sana Iqbal", role: "Product Designer", interviewer: "Emma Wilson", date: "Apr 3 · 11:30", rating: 5, status: "Submitted" },
];

const PANELS: InterviewPanel[] = [
  { id: "P1", name: "Engineering — Final", stage: "Onsite · Final", members: ["Diego Torres", "Sarah Chen", "Tom Walsh"], rubric: "Tech + System Design + Cultural", tone: "primary", scheduled: 4, icon: Code2 },
  { id: "P2", name: "Design — Portfolio", stage: "Onsite · Round 2", members: ["Emma Wilson", "Sophie Laurent"], rubric: "Portfolio review + Design crit", tone: "info", scheduled: 2, icon: Smile },
  { id: "P3", name: "Sales — Mock Pitch", stage: "Onsite · Final", members: ["James Okafor", "Alex Morgan"], rubric: "Discovery + Demo + Close", tone: "success", scheduled: 3, icon: Mic },
  { id: "P4", name: "Data — Technical", stage: "Virtual · Round 3", members: ["Raj Sharma"], rubric: "ML fundamentals + Case study", tone: "warning", scheduled: 2, icon: ListChecks },
  { id: "P5", name: "Leadership — Executive", stage: "Onsite · Final", members: ["Priya Patel", "Alex Morgan", "Sarah Chen"], rubric: "Strategy + Leadership + Cultural", tone: "destructive", scheduled: 1, icon: Users },
  { id: "P6", name: "People — Cultural", stage: "Virtual · Round 1", members: ["Priya Patel"], rubric: "Values alignment + Behavioral", tone: "primary", scheduled: 5, icon: CircleDot },
];

const RUBRICS: RubricTemplate[] = [
  { id: "R1", name: "Backend System Design", type: "System", stages: 3, lastUsed: "Apr 12", uses: 14, tone: "primary", criteria: ["Scoping & requirements", "API design", "Data modeling", "Scalability & trade-offs"] },
  { id: "R2", name: "Frontend Live Coding", type: "Tech", stages: 2, lastUsed: "Apr 10", uses: 11, tone: "info", criteria: ["Code quality", "React patterns", "Accessibility", "Testing mindset"] },
  { id: "R3", name: "Cultural & Values", type: "Cultural", stages: 1, lastUsed: "Apr 11", uses: 22, tone: "success", criteria: ["Collaboration", "Ownership", "Growth mindset", "Customer empathy"] },
  { id: "R4", name: "Sales Mock Pitch", type: "Panel", stages: 2, lastUsed: "Apr 8", uses: 8, tone: "warning", criteria: ["Discovery", "Demo fluency", "Objection handling", "Close technique"] },
  { id: "R5", name: "Data Science Case", type: "Tech", stages: 3, lastUsed: "Apr 6", uses: 6, tone: "destructive", criteria: ["Problem framing", "Feature engineering", "Model selection", "Business impact"] },
  { id: "R6", name: "Leadership Behavioral", type: "Cultural", stages: 1, lastUsed: "Apr 4", uses: 9, tone: "primary", criteria: ["Vision", "People leadership", "Conflict resolution", "Stakeholder mgmt"] },
];

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const typeMeta: Record<string, { variant: "default" | "info" | "warning" | "destructive" | "success"; icon: LucideIcon }> = {
  technical: { variant: "info", icon: Code2 },
  tech: { variant: "info", icon: Code2 },
  cultural: { variant: "success", icon: Smile },
  "system-design": { variant: "default", icon: ListChecks },
  system: { variant: "default", icon: ListChecks },
  panel: { variant: "warning", icon: Users },
  screening: { variant: "default", icon: CircleDot },
  portfolio: { variant: "info", icon: FileText },
};

function getTypeMeta(type: string) {
  return typeMeta[type] ?? { variant: "default" as const, icon: CircleDot };
}

const statusVariant: Record<InterviewStatus, "secondary" | "warning" | "success" | "destructive"> = {
  SCHEDULED: "secondary",
  COMPLETED: "success",
  CANCELLED: "destructive",
  NO_SHOW: "warning",
};

const feedbackVariant: Record<FeedbackStatus, "warning" | "success" | "destructive"> = {
  Pending: "warning",
  Submitted: "success",
  Overdue: "destructive",
};

function StarRating({ value, max = 5 }: { value: number; max?: number }) {
  return (
    <div className="inline-flex items-center gap-1">
      <div className="inline-flex items-center gap-0.5">
        {Array.from({ length: max }).map((_, i) => {
          const filled = i + 1 <= Math.floor(value);
          const half = !filled && i + 0.5 <= value;
          return (
            <Star
              key={i}
              className={cn(
                "h-3.5 w-3.5",
                filled ? "fill-amber-400 text-amber-400" : half ? "fill-amber-400/50 text-amber-400" : "text-muted-foreground/30",
              )}
            />
          );
        })}
      </div>
      {value > 0 && <span className="ml-1 text-xs tabular-nums text-muted-foreground">{value.toFixed(1)}</span>}
    </div>
  );
}

function ProgressBar({ value, tone = "primary" }: { value: number; tone?: "primary" | "info" | "success" | "warning" | "destructive" }) {
  const toneClass: Record<string, string> = {
    primary: "bg-primary",
    info: "bg-info",
    success: "bg-success",
    warning: "bg-warning",
    destructive: "bg-destructive",
  };
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
      <div className={cn("h-full rounded-full transition-all", toneClass[tone])} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Module                                                             */
/* ------------------------------------------------------------------ */

export function InterviewsModule() {
  // ─── TanStack Query data ────────────────────────────────────
  const { items: interviews, isLoading } = useInterviews();

  // ─── KPI stats (computed from live data) ────────────────────
  const todayStr = todayIso();
  const todayCount = interviews.filter((i) => (i.date && i.date === todayStr) || (i.date && i.date.startsWith(todayStr))).length;
  const weekCount = interviews.filter((i) => isThisWeek(i.date ?? "")).length;
  const pendingFeedback = interviews.filter((i) => (i.status === "COMPLETED" || (i.status as string) === "completed") && !i.rating).length;
  const rated = interviews.filter((i) => i.rating && i.rating > 0);
  const avgRating = rated.length > 0
    ? (rated.reduce((s, i) => s + (i.rating || 0), 0) / rated.length).toFixed(1)
    : "—";

  return (
    <ModuleScaffold>
      <PageHeader
        title="Interviews"
        description={`${interviews.length} scheduling and feedback`}
        icon={<Video className="h-5 w-5" />}
        breadcrumbs={[{ label: "Hiring" }, { label: "Interviews" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Templates — opened")}>
              <LayoutTemplate className="h-4 w-4" /> Templates
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("interviews")}>
              <Download className="h-4 w-4" /> Export
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-interview")}>
              <Plus className="h-4 w-4" /> Schedule
            </Button>
          </React.Fragment>
        }
      />

      {/* KPI row — computed from live data */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Today"
          value={isLoading ? "—" : todayCount}
          change={2}
          changeLabel="vs avg day"
          icon={CalendarDays}
          tone="primary"
          trend={[3, 4, 5, 4, 6, 6]}
        />
        <StatCard
          label="This Week"
          value={isLoading ? "—" : weekCount}
          change={3}
          changeLabel="vs last wk"
          icon={VideoIcon}
          tone="info"
          trend={[12, 14, 15, 16, 17, 18]}
        />
        <StatCard
          label="Pending Feedback"
          value={isLoading ? "—" : pendingFeedback}
          icon={AlertCircle}
          tone="warning"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">{pendingFeedback} awaiting</span>
              <button className="font-medium text-primary hover:underline">Review →</button>
            </div>
          }
        />
        <StatCard
          label="Avg Rating"
          value={isLoading ? "—" : `${avgRating}/5`}
          change={0.2}
          changeLabel="vs last mo"
          icon={Star}
          tone="success"
          trend={[3.7, 3.8, 3.9, 4.0, 4.0, 4.1]}
        />
      </div>

      <Tabs defaultValue="schedule" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="schedule" className="gap-1.5">
            <CalendarDays className="h-4 w-4" /> Schedule
          </TabsTrigger>
          <TabsTrigger value="feedback" className="gap-1.5">
            <FileText className="h-4 w-4" /> Feedback
          </TabsTrigger>
          <TabsTrigger value="panels" className="gap-1.5">
            <Users className="h-4 w-4" /> Panels
          </TabsTrigger>
          <TabsTrigger value="templates" className="gap-1.5">
            <LayoutTemplate className="h-4 w-4" /> Templates
          </TabsTrigger>
        </TabsList>

        <TabsContent value="schedule">
          <ScheduleView interviews={interviews} isLoading={isLoading} />
        </TabsContent>
        <TabsContent value="feedback">
          <FeedbackTable interviews={interviews} isLoading={isLoading} />
        </TabsContent>
        <TabsContent value="panels">
          <PanelsGrid />
        </TabsContent>
        <TabsContent value="templates">
          <TemplatesGrid />
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/*  Schedule view                                                      */
/* ------------------------------------------------------------------ */

function ScheduleView({ interviews, isLoading }: { interviews: Interview[]; isLoading: boolean }) {
  // Sort by date+time ascending
  const sorted = [...interviews].sort((a, b) => {
    const da = `${a.date}T${a.time}`;
    const db = `${b.date}T${b.time}`;
    return da.localeCompare(db);
  });
  const scheduledCount = sorted.filter((i) => i.status === "SCHEDULED" || (i.status as string) === "scheduled").length;
  const completedCount = sorted.filter((i) => i.status === "COMPLETED" || (i.status as string) === "completed").length;

  return (
    <div className="flex flex-col gap-4">
      {/* Day timeline */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Interview Schedule</CardTitle>
            <CardDescription>{sorted.length} interviews · {scheduledCount} scheduled · {completedCount} completed</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Week view — opened")}>
              <CalendarDays className="h-4 w-4" /> Week view
            </Button>
            <Button variant="subtle" size="sm" className="gap-1.5" onClick={() => toast.success("AI scheduling suggestions generated")}>
              <Sparkles className="h-4 w-4" /> AI optimize
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            </div>
          ) : sorted.length === 0 ? (
            <EmptyState
              icon={Video}
              title="No interviews scheduled"
              description="Upcoming interviews will appear here. Schedule a new interview to get started."
              primaryLabel="Schedule"
              primaryAction={() => openActionById("create-interview")}
            />
          ) : (
            <div className="flex flex-col gap-2.5">
              {sorted.map((iv) => {
                const meta = getTypeMeta(iv.type);
                const Icon = meta.icon;
                const typeLabel = INTERVIEW_TYPE_LABEL[iv.type] ?? iv.type;
                const statusLabel = INTERVIEW_STATUS_LABEL[iv.status] ?? iv.status;
                const isScheduled = iv.status === "SCHEDULED" || (iv.status as string) === "scheduled";
                const isCompleted = iv.status === "COMPLETED" || (iv.status as string) === "completed";
                const candidateName = iv.candidate ?? iv.candidateName ?? "Candidate";
                const interviewers = iv.interviewers ?? [];
                return (
                  <div
                    key={iv.id}
                    className={cn(
                      "flex flex-col gap-3 rounded-xl border bg-card p-4 transition-all sm:flex-row sm:items-center",
                      isScheduled ? "border-warning/40 bg-warning/5" : "border-border hover:border-primary/30",
                    )}
                  >
                    {/* Time + duration */}
                    <div className="flex items-center gap-3 sm:w-32 sm:shrink-0">
                      <div className="flex flex-col">
                        <span className="text-sm font-semibold tabular-nums text-foreground">{iv.time}</span>
                        <span className="text-[11px] text-muted-foreground">{fmtDate(iv.date ?? "")}</span>
                      </div>
                      {isScheduled && (
                        <span className="relative flex h-2 w-2">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-warning opacity-75" />
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-warning" />
                        </span>
                      )}
                    </div>

                    {/* Vertical divider */}
                    <div className="hidden h-12 w-px bg-border sm:block" />

                    {/* Candidate + role */}
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <Avatar name={candidateName} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-foreground">{candidateName}</p>
                        <p className="truncate text-[12px] text-muted-foreground">{iv.role}</p>
                      </div>
                    </div>

                    {/* Interviewers */}
                    <div className="flex items-center gap-2 sm:w-44 sm:shrink-0">
                      <AvatarGroup names={interviewers.map((n) => ({ name: n }))} max={3} size="xs" />
                      <span className="hidden text-[11px] text-muted-foreground sm:inline">{interviewers.length} interviewer{interviewers.length > 1 ? "s" : ""}</span>
                    </div>

                    {/* Type badge */}
                    <div className="sm:w-28 sm:shrink-0">
                      <Badge variant={meta.variant} className="gap-1">
                        <Icon className="h-3 w-3" /> {typeLabel}
                      </Badge>
                    </div>

                    {/* Status + join */}
                    <div className="flex items-center justify-between gap-2 sm:w-auto sm:shrink-0">
                      <Badge variant={statusVariant[iv.status]} dot>{statusLabel}</Badge>
                      {isScheduled ? (
                        <Button size="sm" variant="subtle" className="gap-1.5" onClick={() => toast.success(`Joining ${candidateName} interview`)}>
                          <Link2 className="h-3.5 w-3.5" /> Join
                        </Button>
                      ) : isCompleted ? (
                        <Button size="sm" variant="outline" className="gap-1.5" onClick={() => toast.success(`Viewing ${candidateName} notes`)}>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Notes
                        </Button>
                      ) : (
                        <Button size="sm" variant="ghost" className="gap-1.5" onClick={() => toast.success(`Rescheduling ${candidateName}`)}>
                          <Clock className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      <div onClick={(e) => e.stopPropagation()}>
                        <EntityRowActions
                          entity="interviews" module="interviews"
                          id={iv.id}
                          name={candidateName}
                          editActionId="create-interview"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Week calendar grid */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Week of Apr 14</CardTitle>
            <CardDescription>Mon–Fri schedule grid</CardDescription>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon-sm" onClick={() => toast.success("Previous week")}><ChevronRight className="h-4 w-4 rotate-180" /></Button>
            <Button variant="outline" size="icon-sm" onClick={() => toast.success("Next week")}><ChevronRight className="h-4 w-4" /></Button>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="overflow-x-auto scrollbar-thin">
            <div className="min-w-[760px]">
              {/* Header row */}
              <div className="grid grid-cols-[80px_repeat(5,1fr)] gap-2">
                <div />
                {WEEK_DAYS.map((d) => (
                  <div key={d} className="rounded-lg bg-muted/50 px-3 py-2 text-center text-[13px] font-medium text-foreground">
                    {d}
                  </div>
                ))}
              </div>
              {/* Slot rows */}
              <div className="mt-2 flex flex-col gap-2">
                {WEEK_SLOTS.map((slot) => (
                  <div key={slot} className="grid grid-cols-[80px_repeat(5,1fr)] gap-2">
                    <div className="flex items-center justify-end pr-2 text-[11px] font-medium tabular-nums text-muted-foreground">{slot}</div>
                    {WEEK_DAYS.map((d) => {
                      const cell = WEEK_GRID.find((c) => c.day === d && c.slot === slot);
                      if (!cell || !cell.candidate) {
                        return <div key={d} className="min-h-[64px] rounded-lg border border-dashed border-border" />;
                      }
                      const meta = getTypeMeta(cell.type!);
                      const Icon = meta.icon;
                      const typeLabel = INTERVIEW_TYPE_LABEL[cell.type!] ?? cell.type!;
                      return (
                        <div
                          key={d}
                          className={cn(
                            "flex min-h-[64px] flex-col justify-between rounded-lg border p-2.5",
                            meta.variant === "default" && "border-border/60 bg-muted/20",
                            meta.variant === "info" && "border-info/30 bg-info/5",
                            meta.variant === "success" && "border-success/30 bg-success/5",
                            meta.variant === "warning" && "border-warning/30 bg-warning/5",
                            meta.variant === "destructive" && "border-destructive/30 bg-destructive/5",
                          )}
                        >
                          <div className="flex items-center gap-1">
                            <Icon className="h-3 w-3 text-muted-foreground" />
                            <Badge variant={meta.variant} size="sm" className="px-1">{typeLabel}</Badge>
                          </div>
                          <p className="truncate text-[12px] font-medium text-foreground">{cell.candidate}</p>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Feedback table                                                     */
/* ------------------------------------------------------------------ */

function FeedbackTable({ interviews, isLoading }: { interviews: Interview[]; isLoading: boolean }) {
  // Normalize legacy lowercase type/status to production enum display
  const normType = (t?: string) => {
    if (!t) return "—";
    const key = t.toLowerCase();
    return INTERVIEW_TYPE_LABEL[key] ?? INTERVIEW_TYPE_LABEL[t] ?? t;
  };
  const normTypeVariant = (t?: string) => {
    if (!t) return "default" as const;
    return getTypeMeta(t.toLowerCase()).variant;
  };
  const normTypeIcon = (t?: string) => {
    if (!t) return CircleDot;
    return getTypeMeta(t.toLowerCase()).icon;
  };
  const normStatus = (s?: string) => {
    if (!s) return "—";
    if (INTERVIEW_STATUS_LABEL[s as InterviewStatus]) return INTERVIEW_STATUS_LABEL[s as InterviewStatus];
    const key = s.toLowerCase().replace(/-/g, "");
    if (key === "scheduled") return "Scheduled";
    if (key === "completed") return "Completed";
    if (key === "cancelled") return "Cancelled";
    if (key === "noshow") return "No-show";
    return s;
  };
  const normStatusVariant = (s?: string) => {
    if (!s) return "secondary" as const;
    const key = s.toLowerCase().replace(/-/g, "");
    if (key === "scheduled") return "secondary" as const;
    if (key === "completed") return "success" as const;
    if (key === "cancelled") return "destructive" as const;
    if (key === "noshow") return "warning" as const;
    return "secondary" as const;
  };

  const fmtDateTime = (iso?: string, legacyDate?: string, legacyTime?: string) => {
    if (iso) {
      const d = new Date(iso);
      if (!isNaN(d.getTime())) {
        return d.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
      }
    }
    if (legacyDate) return `${legacyDate}${legacyTime ? " · " + legacyTime : ""}`;
    return "—";
  };

  const RECO_LABEL: Record<string, string> = {
    STRONG_HIRE: "Strong hire",
    HIRE: "Hire",
    NO_HIRE: "No hire",
    STRONG_NO_HIRE: "Strong no hire",
  };
  const RECO_TONE: Record<string, "success" | "info" | "warning" | "destructive"> = {
    STRONG_HIRE: "success",
    HIRE: "info",
    NO_HIRE: "warning",
    STRONG_NO_HIRE: "destructive",
  };

  const columns: Column<Interview>[] = [
    {
      key: "candidateName",
      header: "Candidate",
      width: "minmax(200px,1.3fr)",
      sortValue: (r) => r.candidateName ?? r.candidate ?? "",
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.candidateName ?? r.candidate ?? "?"} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.candidateName ?? r.candidate ?? "—"}</p>
            <p className="truncate text-[11px] text-muted-foreground">{r.role}</p>
          </div>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      width: "minmax(160px,1fr)",
      sortValue: (r) => r.role,
      cell: (r) => <span className="truncate text-[13px] text-muted-foreground">{r.role}</span>,
    },
    {
      key: "type",
      header: "Type",
      width: "120px",
      sortValue: (r) => r.type ?? "",
      cell: (r) => {
        const Icon = normTypeIcon(r.type);
        return (
          <Badge variant={normTypeVariant(r.type)} size="sm">
            <Icon className="h-3 w-3" /> {normType(r.type)}
          </Badge>
        );
      },
    },
    {
      key: "scheduledAt",
      header: "Scheduled",
      width: "180px",
      sortValue: (r) => r.scheduledAt ?? r.date ?? "",
      cell: (r) => (
        <span className="inline-flex items-center gap-1 text-[13px] tabular-nums text-muted-foreground">
          <Clock className="h-3 w-3" />
          {fmtDateTime(r.scheduledAt, r.date, r.time)}
        </span>
      ),
    },
    {
      key: "duration",
      header: "Duration",
      width: "100px",
      align: "right",
      sortValue: (r) => r.duration ?? 0,
      cell: (r) => (
        <span className="tabular-nums text-[13px] text-muted-foreground">
          {r.duration ? `${r.duration}m` : "—"}
        </span>
      ),
    },
    {
      key: "interviewerId",
      header: "Interviewer",
      width: "minmax(160px,1fr)",
      sortValue: (r) => r.interviewerId ?? r.interviewers?.[0] ?? "",
      cell: (r) => {
        const interviewer = r.interviewerId ?? r.interviewers?.[0] ?? "";
        if (!interviewer) return <span className="text-[12px] text-muted-foreground">—</span>;
        return (
          <div className="flex items-center gap-2">
            <Avatar name={interviewer} size="xs" />
            <span className="truncate text-[13px] text-foreground">{interviewer}</span>
          </div>
        );
      },
    },
    {
      key: "applicationId",
      header: "Application",
      width: "120px",
      sortValue: (r) => r.applicationId ?? "",
      cell: (r) => (
        <span className="font-mono text-[12px] text-muted-foreground">{r.applicationId ?? "—"}</span>
      ),
    },
    {
      key: "meetingUrl",
      header: "Meeting",
      width: "80px",
      align: "center",
      sortValue: (r) => r.meetingUrl ?? "",
      cell: (r) => (
        r.meetingUrl ? (
          <a
            href={r.meetingUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-info hover:bg-info/10"
            title={r.meetingUrl}
          >
            <Link2 className="h-3.5 w-3.5" />
          </a>
        ) : <span className="text-[12px] text-muted-foreground">—</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      width: "120px",
      sortValue: (r) => r.status,
      cell: (r) => (
        <Badge variant={normStatusVariant(r.status)} dot>{normStatus(r.status)}</Badge>
      ),
    },
    {
      key: "rating",
      header: "Rating",
      width: "130px",
      align: "center",
      sortValue: (r) => r.rating ?? 0,
      cell: (r) =>
        r.rating && r.rating > 0 ? (
          <StarRating value={r.rating} />
        ) : (
          <span className="text-[12px] italic text-muted-foreground">— not rated</span>
        ),
    },
    {
      key: "recommendation",
      header: "Recommendation",
      width: "140px",
      sortValue: (r) => r.recommendation ?? "",
      cell: (r) => (
        r.recommendation ? (
          <Badge variant={RECO_TONE[r.recommendation] ?? "secondary"} size="sm" dot>
            {RECO_LABEL[r.recommendation] ?? r.recommendation}
          </Badge>
        ) : <span className="text-[12px] text-muted-foreground">—</span>
      ),
    },
    {
      key: "feedback",
      header: "Feedback",
      width: "minmax(180px,1.4fr)",
      sortValue: (r) => r.feedback ?? r.notes ?? "",
      cell: (r) => (
        <p className="line-clamp-2 text-[12px] text-muted-foreground">
          {r.feedback ?? r.notes ?? "—"}
        </p>
      ),
    },
    {
      key: "actions",
      header: "",
      width: "80px",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="sm" className="gap-1.5 text-[13px]" onClick={() => toast.success(`Viewing ${r.candidateName ?? r.candidate} feedback`)}>
            <Eye className="h-3.5 w-3.5" /> View
          </Button>
          <EntityRowActions
            entity="interviews" module="interviews"
            id={r.id}
            name={r.candidateName ?? r.candidate ?? r.id}
            editActionId="create-interview"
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

  if (interviews.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        title="No feedback yet"
        description="Completed interviews will appear here for feedback submission."
        primaryLabel="Schedule"
        primaryAction={() => openActionById("create-interview")}
      />
    );
  }

  return (
    <DataTable<Interview>
      columns={columns}
      data={interviews}
      getRowId={(r) => r.id}
      searchPlaceholder="Search candidates, interviewers, roles..."
      searchKeys={["candidateName", "candidate", "role", "interviewerId", "interviewers", "applicationId", "type", "status", "feedback", "notes"]}
      defaultSort={{ key: "scheduledAt", dir: "desc" }}
      bulkActions={[
        { label: "Send reminder", onClick: (sel) => toast.success(`Reminders sent for ${sel.length}`) },
        { label: "Export", onClick: () => quickExport("interview-feedback") },
      ]}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Panels grid                                                        */
/* ------------------------------------------------------------------ */

function PanelsGrid() {
  const toneClass: Record<string, string> = {
    primary: "bg-primary/10 text-primary ring-primary/15",
    info: "bg-info/10 text-info ring-info/20",
    success: "bg-success/10 text-success ring-success/20",
    warning: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
    destructive: "bg-destructive/10 text-destructive ring-destructive/20",
  };
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {PANELS.map((p) => {
        const Icon = p.icon;
        return (
          <Card key={p.id} interactive className="flex flex-col">
            <CardHeader className="flex-row items-start gap-3">
              <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1", toneClass[p.tone])}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <CardTitle className="truncate text-[15px]">{p.name}</CardTitle>
                <CardDescription className="mt-0.5 flex items-center gap-1.5">
                  <CalendarDays className="h-3 w-3" /> {p.stage}
                </CardDescription>
              </div>
              <Badge variant="outline" size="sm">{p.scheduled} this wk</Badge>
            </CardHeader>
            <CardContent className="flex-1 pt-0">
              <div className="rounded-lg bg-muted/40 p-3">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Rubric</p>
                <p className="mt-1 text-[13px] font-medium text-foreground">{p.rubric}</p>
              </div>
              <div className="mt-3">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Members ({p.members.length})</p>
                <div className="mt-2 flex items-center gap-2">
                  <AvatarGroup names={p.members.map((m) => ({ name: m }))} max={4} size="sm" />
                  <span className="text-[12px] text-muted-foreground">{p.members.join(" · ")}</span>
                </div>
              </div>
            </CardContent>
            <CardFooter className="justify-between border-t border-border/60 pt-4">
              <Button variant="ghost" size="sm" className="gap-1.5 text-[13px]" onClick={() => toast.success(`Editing ${p.name} panel`)}>
                Edit panel <ChevronRight className="h-3.5 w-3.5" />
              </Button>
              <Button variant="subtle" size="sm" className="gap-1.5" onClick={() => openActionById("create-interview")}>
                <Plus className="h-3.5 w-3.5" /> Schedule
              </Button>
            </CardFooter>
          </Card>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Templates grid                                                     */
/* ------------------------------------------------------------------ */

function TemplatesGrid() {
  const toneClass: Record<string, string> = {
    primary: "bg-primary/10 text-primary ring-primary/15",
    info: "bg-info/10 text-info ring-info/20",
    success: "bg-success/10 text-success ring-success/20",
    warning: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
    destructive: "bg-destructive/10 text-destructive ring-destructive/20",
  };
  const typeBadge: Record<string, "default" | "info" | "success" | "warning" | "destructive"> = {
    "system-design": "default",
    system: "default",
    technical: "info",
    tech: "info",
    cultural: "success",
    panel: "warning",
    screening: "info",
    portfolio: "info",
  };
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {RUBRICS.map((r) => {
        return (
          <Card key={r.id} interactive className="flex flex-col">
            <CardHeader className="flex-row items-start gap-3">
              <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1", toneClass[r.tone])}>
                <FileText className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <CardTitle className="truncate text-[15px]">{r.name}</CardTitle>
                <CardDescription className="mt-0.5 flex items-center gap-2">
                  <Badge variant={typeBadge[r.type]} size="sm">{r.type}</Badge>
                  <span className="text-muted-foreground">{r.stages} stage{r.stages > 1 ? "s" : ""}</span>
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="flex-1 pt-0">
              <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Scoring criteria</p>
              <ul className="mt-2 flex flex-col gap-1.5">
                {r.criteria.map((c, i) => (
                  <li key={i} className="flex items-center gap-2 text-[13px] text-foreground">
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                    {c}
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Badge variant="outline" size="sm">{r.uses} uses</Badge>
                <Badge variant="secondary" size="sm">Last used {r.lastUsed}</Badge>
              </div>
            </CardContent>
            <CardFooter className="justify-between border-t border-border/60 pt-4">
              <Button variant="ghost" size="sm" className="gap-1.5 text-[13px]" onClick={() => toast.success(`Previewing ${r.name}`)}>
                Preview <ChevronRight className="h-3.5 w-3.5" />
              </Button>
              <Button variant="subtle" size="sm" className="gap-1.5" onClick={() => toast.success(`Using ${r.name} rubric`)}>
                <Plus className="h-3.5 w-3.5" /> Use rubric
              </Button>
            </CardFooter>
          </Card>
        );
      })}
    </div>
  );
}
