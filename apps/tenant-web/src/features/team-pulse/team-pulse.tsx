"use client";

import type { PulseSummary } from "@/types";
import * as React from "react";
import { useCanExport } from "@/hooks/use-permission";
import { useQuery } from "@tanstack/react-query";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import type { Column } from "@/components/shared/data-table";
import { cn } from "@/lib/utils";
import { audienceLabel } from "@/lib/orbita/audience";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  RadialBarChart,
  RadialBar,
  PolarAngleAxis,
  LineChart,
  Line,
  Legend,
} from "recharts";
import {
  Activity,
  Plus,
  Download,
  TrendingUp,
  Users,
  Smile,
  ThumbsUp,
  Heart,
  Sparkles,
  MessageCircle,
} from "lucide-react";
import { openActionById } from "@/lib/orbita/action-registry";
import { EntityRowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { usePulseSurveys } from "@/hooks/use-entities";
import type { PulseSurvey } from "@/types";
import { apiRequest } from "@/lib/api/client";
import { useActiveWorkspaceId } from "@/lib/stores/auth-store";
import * as XLSX from "xlsx";

/* ------------------------------------------------------------------ */
/*  Baseline Constants / Fallbacks                                     */
/* ------------------------------------------------------------------ */

/* Pulse analytics are rendered entirely from the API (`/api/pulse-surveys/summary`).
   There is deliberately NO demo/mock fallback: when a tenant has no survey data
   the charts show their empty states rather than invented employee sentiment,
   and the XLSX export never contains fabricated rows. */

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const SURVEY_STATUS_VARIANT: Record<string, "secondary" | "success" | "warning"> = {
  draft: "secondary",
  active: "success",
  closed: "warning",
};

const SURVEY_STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  active: "Active",
  closed: "Closed",
};

const fmtDate = (iso?: string) => {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
};

function wordSize(w: number) {
  if (w >= 5) return "text-base font-semibold";
  if (w >= 4) return "text-[15px] font-medium";
  if (w >= 3) return "text-sm font-medium";
  if (w >= 2) return "text-[13px] font-normal";
  return "text-[12px] font-normal";
}

const TONE_BADGE = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/10 text-success",
  warning: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning",
  info: "bg-info/10 text-info",
  destructive: "bg-destructive/10 text-destructive",
  secondary: "bg-secondary text-secondary-foreground",
};

/* ------------------------------------------------------------------ */
/*  Module                                                             */
/* ------------------------------------------------------------------ */

export function TeamPulseModule() {
  const canExport = useCanExport("team-pulse");
  const workspaceId = useActiveWorkspaceId();
  // ─── TanStack Query data ────────────────────────────────────
  const { items: surveys, isLoading } = usePulseSurveys();

  // ─── Real Stats Fetching ────────────────────────────────────
  const surveyVersion = surveys.map((survey) => `${survey.id}:${survey.updatedAt ?? survey.status ?? ""}`).join("|");
  const { data: stats = null, isLoading: isStatsLoading } = useQuery<PulseSummary>({
    queryKey: ["pulse-survey-summary", workspaceId, surveyVersion],
    queryFn: async () => {
      const response = await apiRequest<PulseSummary>("/api/pulse-surveys/summary");
      if (!response.success || !response.data) {
        throw new Error(response.error || response.message || "Failed to load pulse survey summary");
      }
      return response.data;
    },
    enabled: Boolean(workspaceId),
  });

  // ─── KPI stats (computed from live data / stats) ────────────────────
  const activeSurveys = surveys.filter((s) => (s.status ?? "").toLowerCase() === "active").length;
  const draftSurveys = surveys.filter((s) => (s.status ?? "").toLowerCase() === "draft").length;
  const closedSurveys = surveys.filter((s) => (s.status ?? "").toLowerCase() === "closed").length;

  const engagementScore = stats?.engagementScore ?? "—";
  const scoreChange = stats?.scoreChange ?? null;
  const changeLabel = scoreChange === null ? "—" : `${scoreChange > 0 ? "+" : ""}${scoreChange} pts`;

  // ─── Export Handlers ────────────────────────────────────────
  const handleExportDashboard = React.useCallback(() => {
    toast.promise(
      new Promise<void>((resolve, reject) => {
        try {
          const workbook = XLSX.utils.book_new();

          // 1. Summary Metrics
          const summaryData = [
            { Metric: "Engagement Score", Value: engagementScore },
            { Metric: "Active Surveys", Value: activeSurveys },
            { Metric: "Closed Surveys", Value: closedSurveys },
            { Metric: "Change vs previous 30 days", Value: changeLabel },
          ];
          const summarySheet = XLSX.utils.json_to_sheet(summaryData);
          XLSX.utils.book_append_sheet(workbook, summarySheet, "Summary Metrics");

          // 2. Score by Department
          const departmentData = (stats?.departments ?? []).map((d) => ({
            Department: d.name,
            Score: d.score,
            Responses: d.responses,
          }));
          const departmentSheet = XLSX.utils.json_to_sheet(departmentData);
          XLSX.utils.book_append_sheet(workbook, departmentSheet, "Score by Department");

          // 3. Sentiment Timeline
          const sentimentSheet = XLSX.utils.json_to_sheet(stats?.sentimentTimeline ?? []);
          XLSX.utils.book_append_sheet(workbook, sentimentSheet, "Sentiment Timeline");

          // 4. Anonymized Comments
          const commentData = (stats?.comments ?? []).map((c) => ({
            ID: c.id,
            Author: c.author,
            Department: c.dept,
            Sentiment: c.tone,
            Feedback: c.text,
            Time: c.time,
            Survey: c.survey,
          }));
          const commentSheet = XLSX.utils.json_to_sheet(commentData);
          XLSX.utils.book_append_sheet(workbook, commentSheet, "Anonymized Comments");

          const stamp = new Date().toISOString().slice(0, 10);
          XLSX.writeFile(workbook, `team-pulse-report-${stamp}.xlsx`);
          resolve();
        } catch (err) {
          reject(err);
        }
      }),
      {
        loading: "Generating pulse report...",
        success: "Team Pulse report exported successfully!",
        error: "Failed to export report",
      }
    );
  }, [stats, surveys, engagementScore, activeSurveys, closedSurveys, changeLabel]);

  const handleExportSurveys = React.useCallback((surveysToExport: PulseSurvey[]) => {
    toast.promise(
      new Promise<void>((resolve, reject) => {
        try {
          const headers = ["Survey ID", "Survey Name", "Status", "Start Date", "End Date", "Audience", "Anonymous", "Responses Count"];
          const data = surveysToExport.map((s) => ({
            "Survey ID": s.id,
            "Survey Name": s.title || s.name || "",
            "Status": s.status || "",
            "Start Date": fmtDate(s.startsAt),
            "End Date": fmtDate(s.endsAt),
            "Audience": s.audience || "all",
            "Anonymous": s.isAnonymous ? "Yes" : "No",
            "Responses Count": s.responsesCount || 0,
          }));
          const worksheet = XLSX.utils.json_to_sheet(data, { header: headers });
          const workbook = XLSX.utils.book_new();
          XLSX.utils.book_append_sheet(workbook, worksheet, "Surveys");
          const stamp = new Date().toISOString().slice(0, 10);
          XLSX.writeFile(workbook, `pulse-surveys-${stamp}.xlsx`);
          resolve();
        } catch (err) {
          reject(err);
        }
      }),
      {
        loading: "Exporting surveys list...",
        success: "Surveys list exported successfully!",
        error: "Failed to export surveys",
      }
    );
  }, []);

  return (
    <ModuleScaffold>
      <PageHeader
        title="Team Pulse"
        description="Engagement and sentiment tracking"
        icon={<Activity className="h-5 w-5" />}
        breadcrumbs={[{ label: "Talent" }, { label: "Team Pulse" }]}
        actions={
          <React.Fragment>
            {canExport && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={handleExportDashboard}>
                <Download className="h-4 w-4" /> Export
              </Button>
            )}
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-survey")}>
              <Plus className="h-4 w-4" /> New survey
            </Button>
          </React.Fragment>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Engagement Score" value={isStatsLoading ? "—" : engagementScore} icon={Activity} tone="primary" changeLabel={`${stats?.responseCount ?? 0} ${stats?.responseCount === 1 ? "response" : "responses"}`} />
        <StatCard label="Active Surveys" value={isLoading ? "—" : activeSurveys} icon={MessageCircle} tone="success" changeLabel={`${draftSurveys} ${draftSurveys === 1 ? "draft" : "drafts"}`} />
        <StatCard label="Surveys Closed" value={isLoading ? "—" : closedSurveys} icon={ThumbsUp} tone="info" />
        <StatCard
          label="Change"
          value={isStatsLoading ? "—" : changeLabel}
          icon={TrendingUp}
          tone="warning"
          changeLabel="last 30 days vs previous 30"
        />
      </div>

      <Tabs defaultValue="overview" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="overview" className="gap-1.5"><Activity className="h-4 w-4" /> Overview</TabsTrigger>
          <TabsTrigger value="surveys" className="gap-1.5"><MessageCircle className="h-4 w-4" /> Surveys</TabsTrigger>
          <TabsTrigger value="sentiment" className="gap-1.5"><Sparkles className="h-4 w-4" /> Sentiment</TabsTrigger>
          <TabsTrigger value="trends" className="gap-1.5"><TrendingUp className="h-4 w-4" /> Trends</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <OverviewTab stats={stats} />
        </TabsContent>
        <TabsContent value="surveys">
          <SurveysTab surveys={surveys} isLoading={isLoading} onExport={handleExportSurveys} />
        </TabsContent>
        <TabsContent value="sentiment">
          <SentimentTab stats={stats} />
        </TabsContent>
        <TabsContent value="trends">
          <TrendsTab stats={stats} />
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/*  Overview — gauge + category bars + sentiment timeline              */
/* ------------------------------------------------------------------ */

function OverviewTab({ stats }: { stats: PulseSummary | null }) {
  const engagementScore = stats?.engagementScore ?? null;
  const departments = stats?.departments ?? [];
  const sentimentTimeline = stats?.sentimentTimeline ?? [];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Engagement gauge */}
      <Card>
        <CardHeader>
          <CardTitle>Engagement score</CardTitle>
          <CardDescription>Average survey score, out of 100</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="relative mx-auto h-[200px] w-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <RadialBarChart
                innerRadius="68%"
                outerRadius="100%"
                data={[{ value: engagementScore ?? 0, fill: "oklch(0.55 0.18 255)" }]}
                startAngle={90}
                endAngle={-270}
              >
                <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                <RadialBar background={{ fill: "var(--muted)" }} dataKey="value" cornerRadius={20} />
              </RadialBarChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-semibold tabular-nums text-foreground">{engagementScore ?? "—"}</span>
              <span className="text-[12px] text-muted-foreground">{engagementScore === null ? "No responses yet" : "out of 100"}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Department breakdown */}
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Score by department</CardTitle>
          <CardDescription>Shown once a department has 3 responses, so no one can be singled out</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {departments.length === 0 && <p className="py-8 text-center text-[13px] text-muted-foreground">Not enough responses yet.</p>}
          {departments.map((d) => (
            <div key={d.name} className="space-y-1.5">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-medium text-foreground">{d.name}</span>
                <span className="font-semibold tabular-nums text-foreground">{d.score}<span className="text-muted-foreground"> / 100</span></span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${d.score}%` }} />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Sentiment timeline */}
      <Card className="lg:col-span-3">
        <CardHeader className="flex-row items-start justify-between max-sm:flex-wrap max-sm:gap-y-3">
          <div>
            <CardTitle>Sentiment timeline</CardTitle>
            <CardDescription>Share of positive (9–10), neutral (7–8) and negative (1–6) scores by month</CardDescription>
          </div>
          <div className="flex max-sm:flex-wrap gap-2">
            <LegendDot color="oklch(0.62 0.15 150)" label="Positive" />
            <LegendDot color="oklch(0.6 0.14 240)" label="Neutral" />
            <LegendDot color="oklch(0.58 0.21 27)" label="Negative" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={sentimentTimeline} margin={{ left: -20, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="posG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.62 0.15 150)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="oklch(0.62 0.15 150)" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="neuG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.6 0.14 240)" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="oklch(0.6 0.14 240)" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="negG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.58 0.21 27)" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="oklch(0.58 0.21 27)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <Tooltip
                  contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                />
                <Area type="monotone" connectNulls dot dataKey="positive" stroke="oklch(0.62 0.15 150)" strokeWidth={2.5} fill="url(#posG)" />
                <Area type="monotone" connectNulls dot dataKey="neutral" stroke="oklch(0.6 0.14 240)" strokeWidth={2} fill="url(#neuG)" />
                <Area type="monotone" connectNulls dot dataKey="negative" stroke="oklch(0.58 0.21 27)" strokeWidth={2} fill="url(#negG)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground">
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Surveys DataTable                                                  */
/* ------------------------------------------------------------------ */

function SurveysTab({ surveys, isLoading, onExport }: { surveys: PulseSurvey[]; isLoading: boolean; onExport: (surveys: PulseSurvey[]) => void }) {
  const canExport = useCanExport("team-pulse");
  const columns: Column<PulseSurvey>[] = [
    {
      key: "name",
      header: "Survey",
      sticky: true,
      width: "minmax(260px, 1.6fr)",
      sortValue: (r) => r.title,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-info/10 text-info ring-1 ring-info/15">
            <MessageCircle className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.title || r.name}</p>
          </div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      width: "110px",
      sortValue: (r) => r.status,
      cell: (r) => {
        const key = (r.status ?? "draft").toLowerCase();
        return <Badge variant={SURVEY_STATUS_VARIANT[key] ?? "secondary"} dot>{SURVEY_STATUS_LABEL[key] ?? r.status}</Badge>;
      },
    },
    {
      key: "responses",
      header: "Window",
      width: "180px",
      sortValue: (r) => r.startsAt,
      cell: (r) => (
        <div className="flex flex-col">
          <span className="text-[13px] tabular-nums text-foreground">{fmtDate(r.startsAt)}</span>
          <span className="text-[11px] tabular-nums text-muted-foreground">→ {fmtDate(r.endsAt || r.deadline)}</span>
        </div>
      ),
    },
    {
      key: "audience",
      header: "Audience",
      width: "130px",
      sortValue: (r) => r.audience ?? "all",
      cell: (r) => (
        <span className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground">
          <Users className="h-3.5 w-3.5" />
          {audienceLabel(r.audience)}
        </span>
      ),
    },
    {
      key: "isAnonymous",
      header: "Anonymous",
      width: "110px",
      align: "center",
      sortValue: (r) => (r.isAnonymous ? "yes" : "no"),
      cell: (r) =>
        r.isAnonymous ? (
          <Badge variant="info" size="sm">Yes</Badge>
        ) : (
          <Badge variant="secondary" size="sm">No</Badge>
        ),
    },
    {
      key: "actions",
      header: "",
      width: "60px",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
          <EntityRowActions
            entity="pulseSurveys" module="team-pulse"
            id={r.id}
            name={r.title || r.name || ""}
            editActionId="create-survey"
            approveStatus={r.status.toUpperCase() === "ACTIVE" ? undefined : "active"}
            rejectStatus={r.status.toUpperCase() === "ACTIVE" ? "closed" : undefined}
            approveCopy={{ label: "Launch", done: "launched" }}
            rejectCopy={{ label: "Close", done: "closed" }}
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

  if (surveys.length === 0) {
    return (
      <EmptyState
        icon={MessageCircle}
        title="No surveys yet"
        description="Launch your first pulse survey to start tracking engagement and sentiment."
        primaryLabel="New survey"
        primaryAction={() => openActionById("create-survey")}
      />
    );
  }

  return (
    <DataTable
      columns={columns}
      data={surveys}
      getRowId={(r) => r.id}
      searchKeys={["title", "name", "status", "audience"]}
      searchPlaceholder="Search surveys..."
      defaultSort={{ key: "status", dir: "asc" }}
      pageSize={10}
      bulkActions={canExport ? [{ label: "Export", icon: Download, onClick: (sel) => onExport(sel.length ? sel : surveys) }] : undefined}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Sentiment — word cloud + comments feed                             */
/* ------------------------------------------------------------------ */

function SentimentTab({ stats }: { stats: PulseSummary | null }) {
  const words = stats?.topThemes ?? [];
  const comments = stats?.comments ?? [];

  // Extract counts for sentiment breakdown from timeline if available
  const timeline = stats?.sentimentTimeline ?? [];
  const lastMonth = timeline[timeline.length - 1];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle>Top themes from comments</CardTitle>
            <CardDescription>Sized by mention frequency · colored by sentiment</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {words.length === 0 && <p className="py-6 text-center text-[13px] text-muted-foreground">Themes appear once people leave comments.</p>}
          <div className="flex flex-wrap items-center gap-2 py-2">
            {words.map((w, i) => (
              <span
                key={w.text}
                className={cn(
                  "rounded-md px-2.5 py-1 transition-colors hover:opacity-80",
                  wordSize(w.weight),
                  TONE_BADGE[w.tone as keyof typeof TONE_BADGE] || TONE_BADGE.secondary,
                )}
                title={`${w.text} · ${w.weight} mentions`}
                style={{ animationDelay: `${i * 30}ms` }}
              >
                {w.text}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-[15px]">Sentiment breakdown</CardTitle>
          <CardDescription>Scores given this month</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {[
            { label: "Positive", pct: lastMonth?.positive ?? 0, tone: "bg-success", color: "text-success" },
            { label: "Neutral", pct: lastMonth?.neutral ?? 0, tone: "bg-info", color: "text-info" },
            { label: "Negative", pct: lastMonth?.negative ?? 0, tone: "bg-destructive", color: "text-destructive" },
          ].map((s) => (
            <div key={s.label}>
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-foreground">{s.label}</span>
                <span className={cn("font-semibold tabular-nums", s.color)}>{s.pct}%</span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted">
                <div className={cn("h-full rounded-full", s.tone)} style={{ width: `${s.pct}%` }} />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="lg:col-span-3">
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle>Recent comments</CardTitle>
            <CardDescription>The 10 latest. Names are hidden for anonymous surveys.</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {comments.length === 0 && <p className="py-6 text-center text-[13px] text-muted-foreground">No comments yet.</p>}
          {comments.map((c) => {
            const toneRing =
              c.tone === "positive" ? "ring-success/20 bg-success/5" :
              c.tone === "negative" ? "ring-destructive/20 bg-destructive/5" :
              "ring-info/20 bg-info/5";
            const toneBadge =
              c.tone === "positive" ? "success" :
              c.tone === "negative" ? "destructive" : "info";
            const Icon = c.tone === "positive" ? Smile : c.tone === "negative" ? Heart : MessageCircle;
            return (
              <div key={c.id} className={cn("flex gap-3 rounded-xl p-3 ring-1", toneRing)}>
                <EmployeeAvatar name={c.author} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-medium text-foreground">{c.author}</span>
                    <span className="text-[11px] text-muted-foreground">· {c.dept} · {c.survey}</span>
                    <Badge variant={toneBadge} size="sm" className="ml-auto">
                      <Icon className="h-3 w-3" /> {c.tone}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[13px] leading-snug text-foreground">{c.text}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{c.time}</p>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Trends — multi-line                                                */
/* ------------------------------------------------------------------ */

const LINE_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

function TrendsTab({ stats }: { stats: PulseSummary | null }) {
  const trends = stats?.departmentTrends ?? [];
  const movers = stats?.biggestMovers ?? [];
  const names = (stats?.departments ?? []).map((d) => d.name);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Engagement by department</CardTitle>
          <CardDescription>Last 6 months, for departments with at least 3 responses in a month</CardDescription>
        </CardHeader>
        <CardContent>
          {names.length === 0 ? (
            <p className="flex h-[300px] items-center justify-center text-[13px] text-muted-foreground">Not enough responses yet.</p>
          ) : (
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trends} margin={{ left: -20, right: 8, top: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <YAxis domain={[0, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <Tooltip
                    contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {names.map((name, i) => (
                    <Line
                      key={name}
                      type="monotone"
                      name={name}
                      dataKey={(row: PulseSummary["departmentTrends"][number]) => row.scores[name]}
                      stroke={LINE_COLORS[i % LINE_COLORS.length]}
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      connectNulls
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-[15px]">Biggest movers</CardTitle>
          <CardDescription>Change vs last month</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {movers.length === 0 && <p className="text-[13px] text-muted-foreground">Needs two months of responses.</p>}
          {movers.map((d) => (
            <div key={d.dept} className="flex items-center justify-between rounded-lg border border-border p-3">
              <span className="text-[13px] font-medium text-foreground">{d.dept}</span>
              <Badge variant={d.delta > 0 ? "success" : "destructive"} dot>{d.delta > 0 ? "+" : ""}{d.delta} pts</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
