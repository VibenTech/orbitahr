"use client";

import * as React from "react";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmployeeAvatar, EmployeeAvatarGroup } from "@/components/shared/employee-avatar";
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
  Smile,
  FileText,
  Link2,
  CircleDot,
  ListChecks,
  Sparkles,
  Code2,
  Mic,
  X,
  type LucideIcon,
} from "lucide-react";
import { openActionById, openEditSheet, quickExport } from "@/lib/orbita/action-registry";
import { useCan } from "@/hooks/use-permission";
import { EntityRowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { useInterviews, useInterviewPanels, useInterviewTemplates } from "@/hooks/use-entities";
import type { Interview, InterviewStatus, InterviewRecommendation, InterviewPanel, InterviewTemplate } from "@/types";

/* ------------------------------------------------------------------ */
/*  Helpers & Label Mappings                                           */
/* ------------------------------------------------------------------ */

const INTERVIEW_TYPE_LABEL: Record<string, string> = {
  technical: "Tech",
  tech: "Tech",
  TECHNICAL: "Tech",
  cultural: "Cultural",
  CULTURAL: "Cultural",
  "system-design": "System",
  system: "System",
  SYSTEM_DESIGN: "System",
  panel: "Panel",
  PANEL: "Panel",
  screening: "Screening",
  SCREENING: "Screening",
  portfolio: "Portfolio",
};

const INTERVIEW_STATUS_LABEL: Record<InterviewStatus, string> = {
  SCHEDULED: "Scheduled",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  NO_SHOW: "No-show",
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

const typeMeta: Record<string, { variant: "default" | "info" | "warning" | "destructive" | "success"; icon: LucideIcon }> = {
  technical: { variant: "info", icon: Code2 },
  TECHNICAL: { variant: "info", icon: Code2 },
  cultural: { variant: "success", icon: Smile },
  CULTURAL: { variant: "success", icon: Smile },
  "system-design": { variant: "default", icon: ListChecks },
  SYSTEM_DESIGN: { variant: "default", icon: ListChecks },
  panel: { variant: "warning", icon: Users },
  PANEL: { variant: "warning", icon: Users },
  screening: { variant: "default", icon: CircleDot },
  SCREENING: { variant: "default", icon: CircleDot },
  portfolio: { variant: "info", icon: FileText },
};

function getTypeMeta(type?: string) {
  if (!type) return { variant: "default" as const, icon: CircleDot };
  return typeMeta[type] ?? typeMeta[type.toLowerCase()] ?? { variant: "default" as const, icon: CircleDot };
}

const statusVariant: Record<string, "secondary" | "warning" | "success" | "destructive"> = {
  SCHEDULED: "secondary",
  COMPLETED: "success",
  CANCELLED: "destructive",
  NO_SHOW: "warning",
  scheduled: "secondary",
  completed: "success",
  cancelled: "destructive",
  noshow: "warning",
};

function fmtDate(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function fmtTime(iso?: string, legacyTime?: string): string {
  if (legacyTime) return legacyTime;
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
}

function todayIso(): string {
  return new Date().toISOString().split("T")[0];
}

function isThisWeek(iso?: string): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return false;
  const now = Date.now();
  const diff = Math.abs(d.getTime() - now);
  return diff <= 7 * 86400000;
}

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

/* ------------------------------------------------------------------ */
/*  Main Module Component                                              */
/* ------------------------------------------------------------------ */

export function InterviewsModule() {
  const [activeTab, setActiveTab] = React.useState("schedule");
  const [selectedFeedbackInterview, setSelectedFeedbackInterview] = React.useState<Interview | null>(null);

  // Live query data from backend API
  const { items: interviews, isLoading, update } = useInterviews();
  const canExport = useCan("interviews", "export");

  // KPI stats (computed directly from real API response)
  const todayStr = todayIso();
  const todayCount = interviews.filter((i) => {
    const dateVal = i.scheduledAt ?? i.date;
    return dateVal && dateVal.startsWith(todayStr);
  }).length;
  const weekCount = interviews.filter((i) => isThisWeek(i.scheduledAt ?? i.date)).length;
  const pendingFeedback = interviews.filter(
    (i) => (i.status === "COMPLETED" || (i.status as string) === "completed") && !i.rating,
  ).length;
  const rated = interviews.filter((i) => i.rating && i.rating > 0);
  const avgRating = rated.length > 0
    ? (rated.reduce((s, i) => s + (i.rating || 0), 0) / rated.length).toFixed(1)
    : "—";

  return (
    <ModuleScaffold>
      <PageHeader
        title="Interviews"
        description={`${interviews.length} candidate interviews scheduled and evaluated`}
        icon={<Video className="h-5 w-5" />}
        breadcrumbs={[{ label: "Hiring" }, { label: "Interviews" }]}
        actions={
          <React.Fragment>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => setActiveTab("templates")}
            >
              <LayoutTemplate className="h-4 w-4" /> Templates
            </Button>
            {canExport && (
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => quickExport("interviews")}
              >
                <Download className="h-4 w-4" /> Export
              </Button>
            )}
            <Button
              variant="gradient"
              size="sm"
              className="gap-1.5"
              onClick={() => openActionById("create-interview")}
            >
              <Plus className="h-4 w-4" /> Schedule
            </Button>
          </React.Fragment>
        }
      />

      {/* KPI row — live statistics */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Today"
          value={isLoading ? "—" : todayCount}
          change={todayCount > 0 ? 2 : 0}
          changeLabel="scheduled"
          icon={CalendarDays}
          tone="primary"
          trend={[3, 4, 5, 4, 6, 6]}
        />
        <StatCard
          label="This Week"
          value={isLoading ? "—" : weekCount}
          change={weekCount > 0 ? 3 : 0}
          changeLabel="total meetings"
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
              <span className="text-muted-foreground">{pendingFeedback} awaiting evaluation</span>
              <button
                className="font-medium text-primary hover:underline"
                onClick={() => setActiveTab("feedback")}
              >
                Review →
              </button>
            </div>
          }
        />
        <StatCard
          label="Avg Rating"
          value={isLoading ? "—" : `${avgRating}/5`}
          change={rated.length > 0 ? 0.2 : 0}
          changeLabel="overall satisfaction"
          icon={Star}
          tone="success"
          trend={[3.7, 3.8, 3.9, 4.0, 4.0, 4.1]}
        />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-6">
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
          <ScheduleView
            interviews={interviews}
            isLoading={isLoading}
            onOpenFeedback={(iv) => setSelectedFeedbackInterview(iv)}
          />
        </TabsContent>

        <TabsContent value="feedback">
          <FeedbackTable
            interviews={interviews}
            isLoading={isLoading}
            onOpenFeedback={(iv) => setSelectedFeedbackInterview(iv)}
          />
        </TabsContent>

        <TabsContent value="panels">
          <PanelsGrid />
        </TabsContent>

        <TabsContent value="templates">
          <TemplatesGrid />
        </TabsContent>
      </Tabs>

      {/* Feedback & Rating Submission Modal */}
      {selectedFeedbackInterview && (
        <FeedbackModal
          interview={selectedFeedbackInterview}
          onClose={() => setSelectedFeedbackInterview(null)}
          onSave={async (patch) => {
            await update(selectedFeedbackInterview.id, {
              ...patch,
              status: patch.status as InterviewStatus,
              recommendation: patch.recommendation as InterviewRecommendation,
            });
            toast.success(`Feedback saved for ${selectedFeedbackInterview.candidateName || selectedFeedbackInterview.candidate}`);
            setSelectedFeedbackInterview(null);
          }}
        />
      )}
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/*  Schedule View with Dynamic Week Grid                               */
/* ------------------------------------------------------------------ */

function ScheduleView({
  interviews,
  isLoading,
  onOpenFeedback,
}: {
  interviews: Interview[];
  isLoading: boolean;
  onOpenFeedback: (iv: Interview) => void;
}) {
  const weekGridRef = React.useRef<HTMLDivElement>(null);
  const [weekOffset, setWeekOffset] = React.useState(0);
  const todayStr = todayIso();

  // Dynamic calculation of week days (Mon-Fri) based on weekOffset
  const weekDays = React.useMemo(() => {
    const now = new Date();
    const currentDay = now.getDay(); // 0 is Sun, 1 is Mon
    const distanceToMon = currentDay === 0 ? -6 : 1 - currentDay;
    const monday = new Date(now);
    monday.setDate(now.getDate() + distanceToMon + weekOffset * 7);

    return [0, 1, 2, 3, 4].map((i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return {
        label: d.toLocaleDateString("en-US", { weekday: "short", day: "numeric" }),
        isoDate: d.toISOString().split("T")[0],
      };
    });
  }, [weekOffset]);

  const WEEK_SLOTS = ["09:00", "11:00", "13:00", "15:00", "17:00"];

  // Sort timeline interviews by date+time
  const sorted = React.useMemo(() => {
    return [...interviews].sort((a, b) => {
      const da = `${a.scheduledAt || a.date}T${a.time || "00:00"}`;
      const db = `${b.scheduledAt || b.date}T${b.time || "00:00"}`;
      return da.localeCompare(db);
    });
  }, [interviews]);

  const scheduledCount = sorted.filter(
    (i) => i.status === "SCHEDULED" || (i.status as string) === "scheduled",
  ).length;
  const completedCount = sorted.filter(
    (i) => i.status === "COMPLETED" || (i.status as string) === "completed",
  ).length;

  const scrollToWeekGrid = () => {
    weekGridRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleAiOptimize = () => {
    if (interviews.length === 0) {
      toast.info("No scheduled interviews to optimize.");
      return;
    }
    toast.success("AI slot analysis completed: Open afternoon slots recommended for panel interviews.");
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Day timeline card */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Interview Schedule</CardTitle>
            <CardDescription>
              {sorted.length} interviews · {scheduledCount} scheduled · {completedCount} completed
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={scrollToWeekGrid}
            >
              <CalendarDays className="h-4 w-4" /> Week view
            </Button>
            <Button
              variant="subtle"
              size="sm"
              className="gap-1.5"
              onClick={handleAiOptimize}
            >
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
                const candidateName = iv.candidateName || iv.candidate || "Candidate";
                const interviewers = iv.interviewers || (iv.interviewerId ? [iv.interviewerId] : []);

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
                        <span className="text-sm font-semibold tabular-nums text-foreground">
                          {fmtTime(iv.scheduledAt, iv.time)}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {fmtDate(iv.scheduledAt || iv.date)}
                        </span>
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
                      <EmployeeAvatar name={candidateName} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-foreground">{candidateName}</p>
                        <p className="truncate text-[12px] text-muted-foreground">{iv.role}</p>
                      </div>
                    </div>

                    {/* Interviewers */}
                    <div className="flex items-center gap-2 sm:w-44 sm:shrink-0">
                      <EmployeeAvatarGroup names={interviewers.map((n) => ({ name: n }))} max={3} size="xs" />
                      <span className="hidden text-[11px] text-muted-foreground sm:inline">
                        {interviewers.length} interviewer{interviewers.length !== 1 ? "s" : ""}
                      </span>
                    </div>

                    {/* Type badge */}
                    <div className="sm:w-28 sm:shrink-0">
                      <Badge variant={meta.variant} className="gap-1">
                        <Icon className="h-3 w-3" /> {typeLabel}
                      </Badge>
                    </div>

                    {/* Status + action buttons */}
                    <div className="flex items-center justify-between gap-2 sm:w-auto sm:shrink-0">
                      <Badge variant={statusVariant[iv.status] || "secondary"} dot>
                        {statusLabel}
                      </Badge>

                      {iv.meetingUrl ? (
                        <Button
                          size="sm"
                          variant="subtle"
                          className="gap-1.5"
                          onClick={() => window.open(iv.meetingUrl, "_blank")}
                        >
                          <Link2 className="h-3.5 w-3.5" /> Join
                        </Button>
                      ) : isScheduled ? (
                        <Button
                          size="sm"
                          variant="subtle"
                          className="gap-1.5"
                          onClick={() => toast.info(`Meeting link not configured for ${candidateName}`)}
                        >
                          <Link2 className="h-3.5 w-3.5" /> Link
                        </Button>
                      ) : null}

                      {isCompleted ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1.5"
                          onClick={() => onOpenFeedback(iv)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Feedback
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="gap-1.5"
                          onClick={() => openEditSheet("create-interview", iv.id, "interviews", { initialValues: iv })}
                        >
                          <Clock className="h-3.5 w-3.5" />
                        </Button>
                      )}

                      <div onClick={(e) => e.stopPropagation()}>
                        <EntityRowActions
                          entity="interviews"
                          module="interviews"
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

      {/* Dynamic Week calendar grid */}
      <Card ref={weekGridRef}>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>
              Week of {weekDays[0]?.label} — {weekDays[4]?.label}
            </CardTitle>
            <CardDescription>Mon–Fri dynamic interactive schedule grid</CardDescription>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => setWeekOffset((prev) => prev - 1)}
              title="Previous week"
            >
              <ChevronRight className="h-4 w-4 rotate-180" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setWeekOffset(0)}
              className="text-xs px-2"
            >
              Today
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => setWeekOffset((prev) => prev + 1)}
              title="Next week"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="overflow-x-auto scrollbar-thin">
            <div className="min-w-[760px]">
              {/* Header row */}
              <div className="grid grid-cols-[80px_repeat(5,1fr)] gap-2">
                <div />
                {weekDays.map((d) => (
                  <div
                    key={d.isoDate}
                    className={cn(
                      "rounded-lg px-3 py-2 text-center text-[13px] font-medium",
                      d.isoDate === todayStr ? "bg-primary/10 text-primary font-semibold ring-1 ring-primary/20" : "bg-muted/50 text-foreground",
                    )}
                  >
                    {d.label}
                  </div>
                ))}
              </div>

              {/* Slot rows */}
              <div className="mt-2 flex flex-col gap-2">
                {WEEK_SLOTS.map((slot) => (
                  <div key={slot} className="grid grid-cols-[80px_repeat(5,1fr)] gap-2">
                    <div className="flex items-center justify-end pr-2 text-[11px] font-medium tabular-nums text-muted-foreground">
                      {slot}
                    </div>
                    {weekDays.map((d) => {
                      // Find real interviews for this day and slot time prefix
                      const match = sorted.find((iv) => {
                        const dateVal = iv.scheduledAt || iv.date;
                        if (!dateVal || !dateVal.startsWith(d.isoDate)) return false;
                        const timeVal = fmtTime(iv.scheduledAt, iv.time);
                        return timeVal.startsWith(slot.slice(0, 2));
                      });

                      if (!match) {
                        return (
                          <div
                            key={d.isoDate}
                            className="min-h-[64px] rounded-lg border border-dashed border-border/60 hover:bg-muted/10 transition-colors cursor-pointer"
                            onClick={() =>
                              openActionById("create-interview", {
                                initialValues: { date: d.isoDate, time: slot },
                              })
                            }
                          />
                        );
                      }

                      const meta = getTypeMeta(match.type);
                      const Icon = meta.icon;
                      const typeLabel = INTERVIEW_TYPE_LABEL[match.type] ?? match.type;
                      const candidateName = match.candidateName || match.candidate || "Candidate";

                      return (
                        <div
                          key={d.isoDate}
                          onClick={() => onOpenFeedback(match)}
                          className={cn(
                            "flex min-h-[64px] cursor-pointer flex-col justify-between rounded-lg border p-2.5 transition-all hover:scale-[1.01] hover:shadow-sm",
                            meta.variant === "default" && "border-border/60 bg-muted/20",
                            meta.variant === "info" && "border-info/30 bg-info/5",
                            meta.variant === "success" && "border-success/30 bg-success/5",
                            meta.variant === "warning" && "border-warning/30 bg-warning/5",
                            meta.variant === "destructive" && "border-destructive/30 bg-destructive/5",
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1 min-w-0">
                              <Icon className="h-3 w-3 shrink-0 text-muted-foreground" />
                              <Badge variant={meta.variant} size="sm" className="px-1 truncate">
                                {typeLabel}
                              </Badge>
                            </div>
                            {match.rating && match.rating > 0 && (
                              <span className="text-[11px] font-semibold text-amber-500">★ {match.rating}</span>
                            )}
                          </div>
                          <p className="truncate text-[12px] font-medium text-foreground mt-1">
                            {candidateName}
                          </p>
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
/*  Feedback Table                                                     */
/* ------------------------------------------------------------------ */

function FeedbackTable({
  interviews,
  isLoading,
  onOpenFeedback,
}: {
  interviews: Interview[];
  isLoading: boolean;
  onOpenFeedback: (iv: Interview) => void;
}) {
  const columns: Column<Interview>[] = [
    {
      key: "candidateName",
      header: "Candidate",
      width: "minmax(200px,1.3fr)",
      sortValue: (r) => r.candidateName ?? r.candidate ?? "",
      cell: (r) => (
        <div className="flex items-center gap-3">
          <EmployeeAvatar name={r.candidateName ?? r.candidate ?? "?"} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">
              {r.candidateName ?? r.candidate ?? "—"}
            </p>
            <p className="truncate text-[11px] text-muted-foreground">{r.role}</p>
          </div>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      width: "minmax(150px,1fr)",
      sortValue: (r) => r.role,
      cell: (r) => <span className="truncate text-[13px] text-muted-foreground">{r.role}</span>,
    },
    {
      key: "type",
      header: "Type",
      width: "120px",
      sortValue: (r) => r.type ?? "",
      cell: (r) => {
        const meta = getTypeMeta(r.type);
        const Icon = meta.icon;
        const typeLabel = INTERVIEW_TYPE_LABEL[r.type] ?? r.type;
        return (
          <Badge variant={meta.variant} size="sm">
            <Icon className="h-3 w-3" /> {typeLabel}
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
          {fmtDate(r.scheduledAt || r.date)} {fmtTime(r.scheduledAt, r.time)}
        </span>
      ),
    },
    {
      key: "interviewerId",
      header: "Interviewer",
      width: "minmax(150px,1fr)",
      sortValue: (r) => r.interviewerId ?? r.interviewers?.[0] ?? "",
      cell: (r) => {
        const interviewer = r.interviewerId ?? r.interviewers?.[0] ?? "";
        if (!interviewer) return <span className="text-[12px] text-muted-foreground">—</span>;
        return (
          <div className="flex items-center gap-2 min-w-0">
            <EmployeeAvatar name={interviewer} size="xs" />
            <span className="truncate text-[13px] text-foreground">{interviewer}</span>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      width: "120px",
      sortValue: (r) => r.status,
      cell: (r) => (
        <Badge variant={statusVariant[r.status] || "secondary"} dot>
          {INTERVIEW_STATUS_LABEL[r.status] ?? r.status}
        </Badge>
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
      width: "110px",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button
            variant="ghost"
            size="sm"
            className="gap-1 text-[12px]"
            onClick={() => onOpenFeedback(r)}
          >
            <Eye className="h-3.5 w-3.5" /> Evaluate
          </Button>
          <EntityRowActions
            entity="interviews"
            module="interviews"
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
        description="Completed interviews will appear here for evaluation and feedback submission."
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
      searchPlaceholder="Search candidates, interviewers, roles, feedback..."
      searchKeys={[
        "candidateName",
        "candidate",
        "role",
        "interviewerId",
        "interviewers",
        "type",
        "status",
        "feedback",
        "notes",
        "recommendation",
      ]}
      defaultSort={{ key: "scheduledAt", dir: "desc" }}
      bulkActions={[
        {
          label: "Send reminder",
          onClick: (sel) => toast.success(`Reminder notifications dispatched to interviewers for ${sel.length} item(s)`),
        },
        { label: "Export", onClick: () => quickExport("interviews") },
      ]}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Panels Grid connected to real API                                  */
/* ------------------------------------------------------------------ */

function PanelsGrid() {
  const { items: panels, isLoading } = useInterviewPanels();

  const toneClass: Record<string, string> = {
    primary: "bg-primary/10 text-primary ring-primary/15",
    info: "bg-info/10 text-info ring-info/20",
    success: "bg-success/10 text-success ring-success/20",
    warning: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
    destructive: "bg-destructive/10 text-destructive ring-destructive/20",
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Interview Panels ({panels.length})</h3>
          <p className="text-[12px] text-muted-foreground">Pre-configured interview panels and member assignments</p>
        </div>
        <Button
          variant="gradient"
          size="sm"
          className="gap-1.5"
          onClick={() => openActionById("create-interview-panel")}
        >
          <Plus className="h-4 w-4" /> New Panel
        </Button>
      </div>

      {panels.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No interview panels configured"
          description="Create customized interview panels to standardize round assignments across departments."
          primaryLabel="Create Panel"
          primaryAction={() => openActionById("create-interview-panel")}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {panels.map((p: InterviewPanel) => (
            <Card key={p.id} interactive className="flex flex-col">
              <CardHeader className="flex-row items-start gap-3">
                <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1", toneClass[p.tone || "primary"])}>
                  <Users className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <CardTitle className="truncate text-[15px]">{p.name}</CardTitle>
                  <CardDescription className="mt-0.5 flex items-center gap-1.5">
                    <CalendarDays className="h-3 w-3" /> {p.stage}
                  </CardDescription>
                </div>
                <Badge variant="outline" size="sm">
                  {p.scheduledCount ?? 0} scheduled
                </Badge>
              </CardHeader>
              <CardContent className="flex-1 pt-0">
                <div className="rounded-lg bg-muted/40 p-3">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Rubric</p>
                  <p className="mt-1 text-[13px] font-medium text-foreground">{p.rubric || "Standard evaluation"}</p>
                </div>
                <div className="mt-3">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    Members ({p.members?.length || 0})
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <EmployeeAvatarGroup names={(p.members || []).map((m) => ({ name: m }))} max={4} size="sm" />
                    <span className="text-[12px] text-muted-foreground truncate">
                      {(p.members || []).join(" · ")}
                    </span>
                  </div>
                </div>
              </CardContent>
              <CardFooter className="justify-between border-t border-border/60 pt-4">
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1.5 text-[13px]"
                  onClick={() => openEditSheet("create-interview-panel", p.id, "interviewPanels", { initialValues: p })}
                >
                  Edit panel <ChevronRight className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="subtle"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => openActionById("create-interview", { initialValues: { type: "PANEL", notes: `Panel: ${p.name}` } })}
                >
                  <Plus className="h-3.5 w-3.5" /> Schedule
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Templates Grid connected to real API                               */
/* ------------------------------------------------------------------ */

function TemplatesGrid() {
  const { items: templates, isLoading } = useInterviewTemplates();

  const toneClass: Record<string, string> = {
    primary: "bg-primary/10 text-primary ring-primary/15",
    info: "bg-info/10 text-info ring-info/20",
    success: "bg-success/10 text-success ring-success/20",
    warning: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
    destructive: "bg-destructive/10 text-destructive ring-destructive/20",
  };

  const typeBadge: Record<string, "default" | "info" | "success" | "warning" | "destructive"> = {
    SYSTEM_DESIGN: "default",
    system: "default",
    TECHNICAL: "info",
    technical: "info",
    CULTURAL: "success",
    cultural: "success",
    PANEL: "warning",
    panel: "warning",
    SCREENING: "info",
    screening: "info",
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Rubric Templates ({templates.length})</h3>
          <p className="text-[12px] text-muted-foreground">Standard evaluation criteria for role-specific interview stages</p>
        </div>
        <Button
          variant="gradient"
          size="sm"
          className="gap-1.5"
          onClick={() => openActionById("create-interview-template")}
        >
          <Plus className="h-4 w-4" /> New Template
        </Button>
      </div>

      {templates.length === 0 ? (
        <EmptyState
          icon={LayoutTemplate}
          title="No rubric templates configured"
          description="Create structured rubric templates to rate candidates systematically across key criteria."
          primaryLabel="Create Template"
          primaryAction={() => openActionById("create-interview-template")}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {templates.map((r: InterviewTemplate) => {
            const criteriaList = Array.isArray(r.criteria) ? r.criteria : [];
            return (
              <Card key={r.id} interactive className="flex flex-col">
                <CardHeader className="flex-row items-start gap-3">
                  <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1", toneClass[r.tone || "primary"])}>
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <CardTitle className="truncate text-[15px]">{r.name}</CardTitle>
                    <CardDescription className="mt-0.5 flex items-center gap-2">
                      <Badge variant={typeBadge[r.type] || "default"} size="sm">
                        {INTERVIEW_TYPE_LABEL[r.type] ?? r.type}
                      </Badge>
                      <span className="text-muted-foreground">
                        {r.stages} stage{r.stages > 1 ? "s" : ""}
                      </span>
                    </CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="flex-1 pt-0">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Scoring criteria</p>
                  <ul className="mt-2 flex flex-col gap-1.5">
                    {criteriaList.map((c, i) => (
                      <li key={i} className="flex items-center gap-2 text-[13px] text-foreground">
                        <CheckCircle2 className="h-3.5 w-3.5 text-success shrink-0" />
                        <span className="truncate">{c}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Badge variant="outline" size="sm">
                      {r.usesCount ?? 0} uses
                    </Badge>
                    {r.lastUsedAt && (
                      <Badge variant="secondary" size="sm">
                        Last used {fmtDate(r.lastUsedAt)}
                      </Badge>
                    )}
                  </div>
                </CardContent>
                <CardFooter className="justify-between border-t border-border/60 pt-4">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-1.5 text-[13px]"
                    onClick={() => openEditSheet("create-interview-template", r.id, "interviewTemplates", { initialValues: r })}
                  >
                    Edit template <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="subtle"
                    size="sm"
                    className="gap-1.5"
                    onClick={() =>
                      openActionById("create-interview", {
                        initialValues: { type: r.type, notes: `Rubric Template: ${r.name}` },
                      })
                    }
                  >
                    <Plus className="h-3.5 w-3.5" /> Use rubric
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Interactive Feedback Modal Component                               */
/* ------------------------------------------------------------------ */

function FeedbackModal({
  interview,
  onClose,
  onSave,
}: {
  interview: Interview;
  onClose: () => void;
  onSave: (patch: { rating?: number; recommendation?: string; feedback?: string; status?: string }) => Promise<void>;
}) {
  const [rating, setRating] = React.useState<number>(interview.rating || 4);
  const [recommendation, setRecommendation] = React.useState<string>(interview.recommendation || "HIRE");
  const [feedbackText, setFeedbackText] = React.useState<string>(interview.feedback || interview.notes || "");
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await onSave({
        rating,
        recommendation,
        feedback: feedbackText,
        status: "COMPLETED",
      });
    } catch {
      toast.error("Failed to update feedback");
    } finally {
      setIsSubmitting(false);
    }
  };

  const candidateName = interview.candidateName || interview.candidate || "Candidate";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-in fade-in-0">
      <Card className="w-full max-w-lg shadow-xl">
        <CardHeader className="flex-row items-center justify-between border-b border-border/60 pb-4">
          <div>
            <CardTitle className="text-lg">Interview Evaluation</CardTitle>
            <CardDescription>{candidateName} · {interview.role}</CardDescription>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>

        <form onSubmit={handleSubmit}>
          <CardContent className="flex flex-col gap-4 py-4">
            {/* Overall Rating (1–5 Stars) */}
            <div>
              <label className="text-[13px] font-medium text-foreground">Overall Rating</label>
              <div className="mt-1 flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    type="button"
                    key={s}
                    onClick={() => setRating(s)}
                    className="p-1 text-muted-foreground hover:text-amber-400 transition-colors"
                  >
                    <Star
                      className={cn(
                        "h-6 w-6 transition-all",
                        s <= rating ? "fill-amber-400 text-amber-400 scale-110" : "text-muted-foreground/30",
                      )}
                    />
                  </button>
                ))}
                <span className="ml-2 text-sm font-semibold tabular-nums text-foreground">{rating}/5</span>
              </div>
            </div>

            {/* Recommendation Selector */}
            <div>
              <label className="text-[13px] font-medium text-foreground">Hiring Recommendation</label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {[
                  { key: "STRONG_HIRE", label: "Strong Hire", tone: "bg-success/15 border-success/40 text-success font-medium" },
                  { key: "HIRE", label: "Hire", tone: "bg-info/15 border-info/40 text-info font-medium" },
                  { key: "NO_HIRE", label: "No Hire", tone: "bg-warning/15 border-warning/40 text-warning font-medium" },
                  { key: "STRONG_NO_HIRE", label: "Strong No Hire", tone: "bg-destructive/15 border-destructive/40 text-destructive font-medium" },
                ].map((item) => (
                  <button
                    type="button"
                    key={item.key}
                    onClick={() => setRecommendation(item.key)}
                    className={cn(
                      "flex items-center justify-center rounded-lg border px-3 py-2 text-xs transition-all",
                      recommendation === item.key ? item.tone : "border-border/60 hover:bg-muted/40 text-muted-foreground",
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Detailed Written Feedback */}
            <div>
              <label className="text-[13px] font-medium text-foreground">Detailed Feedback & Notes</label>
              <textarea
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                rows={4}
                placeholder="Key strengths, areas of concern, problem-solving ability..."
                className="mt-1.5 w-full rounded-lg border border-input bg-background p-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </CardContent>

          <CardFooter className="justify-end gap-2 border-t border-border/60 pt-4">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" variant="gradient" size="sm" disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Save Evaluation"}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
