"use client";

import * as React from "react";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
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
  ChevronRight,
  Send,
} from "lucide-react";
import { openActionById } from "@/lib/orbita/action-registry";
import { EntityRowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { usePulseSurveys } from "@/hooks/use-entities";
import type { PulseSurvey } from "@/types";
import { apiRequest } from "@/lib/api/client";
import * as XLSX from "xlsx";

/* ------------------------------------------------------------------ */
/*  Baseline Constants / Fallbacks                                     */
/* ------------------------------------------------------------------ */

const CATEGORIES = [
  { label: "Leadership", value: 86, fill: "oklch(0.55 0.18 255)" },
  { label: "Growth", value: 79, fill: "oklch(0.62 0.15 150)" },
  { label: "Wellbeing", value: 82, fill: "oklch(0.6 0.14 240)" },
  { label: "Recognition", value: 88, fill: "oklch(0.74 0.16 75)" },
  { label: "Work-life", value: 91, fill: "oklch(0.6 0.14 280)" },
];

const SENTIMENT_TIMELINE = [
  { m: "Oct", positive: 68, neutral: 24, negative: 8 },
  { m: "Nov", positive: 71, neutral: 22, negative: 7 },
  { m: "Dec", positive: 73, neutral: 21, negative: 6 },
  { m: "Jan", positive: 76, neutral: 19, negative: 5 },
  { m: "Feb", positive: 78, neutral: 17, negative: 5 },
  { m: "Mar", positive: 81, neutral: 15, negative: 4 },
];

const WORDS = [
  { text: "flexible hours", weight: 5, tone: "success" as const },
  { text: "great team", weight: 5, tone: "primary" as const },
  { text: "supportive manager", weight: 4, tone: "success" as const },
  { text: "clear goals", weight: 4, tone: "primary" as const },
  { text: "growth path", weight: 4, tone: "info" as const },
  { text: "learning budget", weight: 3, tone: "info" as const },
  { text: "wellness", weight: 3, tone: "success" as const },
  { text: "recognition", weight: 3, tone: "warning" as const },
  { text: "open communication", weight: 3, tone: "primary" as const },
  { text: "workload", weight: 2, tone: "warning" as const },
  { text: "career progression", weight: 3, tone: "info" as const },
  { text: "remote-friendly", weight: 4, tone: "success" as const },
  { text: "training", weight: 2, tone: "info" as const },
  { text: "compensation", weight: 2, tone: "warning" as const },
  { text: "burnout", weight: 2, tone: "destructive" as const },
  { text: "meetings", weight: 2, tone: "warning" as const },
  { text: "collaboration", weight: 3, tone: "primary" as const },
  { text: "ownership", weight: 2, tone: "success" as const },
  { text: "mentoring", weight: 2, tone: "info" as const },
  { text: "process", weight: 1, tone: "secondary" as const },
];

const COMMENTS = [
  { id: "C-1", author: "Sarah Chen", dept: "Engineering", tone: "positive" as const, text: "The flex-hours pilot has been a game changer for my team. We've seen a noticeable lift in focus and a drop in after-hours messages.", time: "2 hr ago", survey: "Q1 Engagement Pulse" },
  { id: "C-2", author: "Marcus Reid", dept: "Sales", tone: "neutral" as const, text: "I'd love to see a clearer career progression for senior AEs. The comp band is opaque right now.", time: "5 hr ago", survey: "Manager Effectiveness" },
  { id: "C-3", author: "Aisha Khan", dept: "Design", tone: "positive" as const, text: "Loving the new design system v2 — it's saving me hours every week. Kudos to the design systems team.", time: "Yesterday", survey: "Q1 Engagement Pulse" },
  { id: "C-4", author: "Tom Walsh", dept: "Engineering", tone: "negative" as const, text: "Workload on the api-gateway team has been very high for 6 weeks. Need more headcount or rebalancing.", time: "Yesterday", survey: "Q1 Engagement Pulse" },
  { id: "C-5", author: "Lena Müller", dept: "Finance", tone: "neutral" as const, text: "Monthly close process is much smoother now. Would still like better tooling for forecasting.", time: "2 days ago", survey: "Remote Work Satisfaction" },
  { id: "C-6", author: "James Okafor", dept: "Sales", tone: "positive" as const, text: "New onboarding program for SDRs is excellent. Up to speed in 3 weeks vs 6 before.", time: "3 days ago", survey: "Onboarding Experience" },
];

const TRENDS = [
  { m: "Oct", Engineering: 78, Sales: 74, Design: 80, People: 82 },
  { m: "Nov", Engineering: 79, Sales: 75, Design: 81, People: 83 },
  { m: "Dec", Engineering: 80, Sales: 76, Design: 82, People: 84 },
  { m: "Jan", Engineering: 81, Sales: 77, Design: 83, People: 85 },
  { m: "Feb", Engineering: 82, Sales: 79, Design: 84, People: 86 },
  { m: "Mar", Engineering: 84, Sales: 80, Design: 85, People: 87 },
];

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
  // ─── TanStack Query data ────────────────────────────────────
  const { items: surveys, isLoading } = usePulseSurveys();

  // ─── Real Stats Fetching ────────────────────────────────────
  const [stats, setStats] = React.useState<any>(null);
  const [isStatsLoading, setIsStatsLoading] = React.useState(true);

  React.useEffect(() => {
    setIsStatsLoading(true);
    apiRequest<any>("/api/pulse-surveys/summary")
      .then((res) => {
        if (res.success && res.data) {
          setStats(res.data);
        }
      })
      .catch((err) => console.error("Error loading pulse stats:", err))
      .finally(() => setIsStatsLoading(false));
  }, [surveys]);

  // ─── KPI stats (computed from live data / stats) ────────────────────
  const activeSurveys = surveys.filter((s) => (s.status ?? "").toLowerCase() === "active").length;
  const draftSurveys = surveys.filter((s) => (s.status ?? "").toLowerCase() === "draft").length;
  const closedSurveys = surveys.filter((s) => (s.status ?? "").toLowerCase() === "closed").length;

  const engagementScore = stats?.engagementScore ?? 84;
  const trendingUp = stats?.trendingUp ?? "8%";
  
  const engagementTrend = stats?.trends?.engagement ?? [78, 80, 79, 81, 82, 84];
  const activeTrend = stats?.trends?.active ?? [2, 3, 3, 4, 4, activeSurveys];
  const closedTrend = stats?.trends?.closed ?? [1, 2, 2, 3, 3, closedSurveys];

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
            { Metric: "Trending Up", Value: trendingUp },
          ];
          const summarySheet = XLSX.utils.json_to_sheet(summaryData);
          XLSX.utils.book_append_sheet(workbook, summarySheet, "Summary Metrics");

          // 2. Score by Category
          const categoryData = (stats?.categories ?? CATEGORIES).map((c: any) => ({
            Category: c.label,
            Score: c.value,
          }));
          const categorySheet = XLSX.utils.json_to_sheet(categoryData);
          XLSX.utils.book_append_sheet(workbook, categorySheet, "Score by Category");

          // 3. Sentiment Timeline
          const sentimentSheet = XLSX.utils.json_to_sheet(stats?.sentimentTimeline ?? SENTIMENT_TIMELINE);
          XLSX.utils.book_append_sheet(workbook, sentimentSheet, "Sentiment Timeline");

          // 4. Anonymized Comments
          const commentData = (stats?.comments ?? COMMENTS).map((c: any) => ({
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
  }, [stats, surveys, engagementScore, activeSurveys, closedSurveys, trendingUp]);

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
            "Responses Count": (s as any).responsesCount || 0,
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
            <Button variant="outline" size="sm" className="gap-1.5" onClick={handleExportDashboard}>
              <Download className="h-4 w-4" /> Export
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-survey")}>
              <Plus className="h-4 w-4" /> New survey
            </Button>
          </React.Fragment>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Engagement Score" value={isStatsLoading ? "—" : engagementScore} icon={Activity} tone="primary" change={4} changeLabel="vs last qtr" trend={engagementTrend} />
        <StatCard label="Active Surveys" value={isLoading ? "—" : activeSurveys} icon={MessageCircle} tone="success" change={6} changeLabel={`${draftSurveys} drafts ready`} trend={activeTrend} />
        <StatCard label="Surveys Closed" value={isLoading ? "—" : closedSurveys} icon={ThumbsUp} tone="info" change={8} changeLabel="vs last qtr" trend={closedTrend} />
        <StatCard
          label="Trending Up"
          value={isStatsLoading ? "—" : trendingUp}
          icon={TrendingUp}
          tone="warning"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">vs last 30 days</span>
              <Badge variant="success" dot>+2 teams</Badge>
            </div>
          }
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

function OverviewTab({ stats }: { stats: any }) {
  const engagementScore = stats?.engagementScore ?? 84;
  const categories = stats?.categories ?? CATEGORIES;
  const sentimentTimeline = stats?.sentimentTimeline ?? SENTIMENT_TIMELINE;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Engagement gauge */}
      <Card>
        <CardHeader>
          <CardTitle>Engagement score</CardTitle>
          <CardDescription>Composite · Q1 2026</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="relative mx-auto h-[200px] w-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <RadialBarChart
                innerRadius="68%"
                outerRadius="100%"
                data={[{ value: engagementScore, fill: "oklch(0.55 0.18 255)" }]}
                startAngle={90}
                endAngle={-270}
              >
                <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                <RadialBar background={{ fill: "var(--muted)" }} dataKey="value" cornerRadius={20} />
              </RadialBarChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-semibold tabular-nums text-foreground">{engagementScore}</span>
              <span className="text-[12px] text-muted-foreground">out of 100</span>
              <span className="mt-1 inline-flex items-center gap-1 text-[12px] font-medium text-success">
                <TrendingUp className="h-3 w-3" /> +4 vs last qtr
              </span>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-4">
            <GaugeStat label="Target" value="85" tone="text-foreground" />
            <GaugeStat label="Industry avg" value="72" tone="text-muted-foreground" />
            <GaugeStat label="Delta" value="+12" tone="text-success" />
          </div>
        </CardContent>
      </Card>

      {/* Category breakdown */}
      <Card className="lg:col-span-2">
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle>Score by category</CardTitle>
            <CardDescription>5 dimensions · weighted composite</CardDescription>
          </div>
          <Button variant="ghost" size="sm" className="gap-1 text-[13px]" onClick={() => toast.success("Category detail — opened")}>
            View detail <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {categories.map((c: any) => (
            <div key={c.label} className="space-y-1.5">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-medium text-foreground">{c.label}</span>
                <span className="font-semibold tabular-nums text-foreground">{c.value}<span className="text-muted-foreground"> / 100</span></span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full transition-all" style={{ width: `${c.value}%`, background: c.fill }} />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Sentiment timeline */}
      <Card className="lg:col-span-3">
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle>Sentiment timeline</CardTitle>
            <CardDescription>Distribution of positive / neutral / negative mentions · 6 mo</CardDescription>
          </div>
          <div className="flex gap-2">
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
                <Area type="monotone" dataKey="positive" stroke="oklch(0.62 0.15 150)" strokeWidth={2.5} fill="url(#posG)" />
                <Area type="monotone" dataKey="neutral" stroke="oklch(0.6 0.14 240)" strokeWidth={2} fill="url(#neuG)" />
                <Area type="monotone" dataKey="negative" stroke="oklch(0.58 0.21 27)" strokeWidth={2} fill="url(#negG)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function GaugeStat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="text-center">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={cn("mt-0.5 text-[15px] font-semibold tabular-nums", tone)}>{value}</p>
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
            <p className="truncate text-[11px] text-muted-foreground">{r.id}</p>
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
          {r.audience ?? "all"}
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
            approveStatus="active"
            rejectStatus="closed"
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
      bulkActions={[
        { label: "Send reminder", icon: Send, onClick: (sel) => toast.success(`Reminders sent for ${sel.length} surveys`) },
        { label: "Export", icon: Download, onClick: (sel) => onExport(sel.length ? (sel as any[]) : surveys) },
      ]}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Sentiment — word cloud + comments feed                             */
/* ------------------------------------------------------------------ */

function SentimentTab({ stats }: { stats: any }) {
  const words = stats?.topThemes ?? WORDS;
  const comments = stats?.comments ?? COMMENTS;

  // Extract counts for sentiment breakdown from timeline if available
  const timeline = stats?.sentimentTimeline ?? SENTIMENT_TIMELINE;
  const lastMonth = timeline[timeline.length - 1] ?? { positive: 78, neutral: 17, negative: 5 };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle>Top themes from comments</CardTitle>
            <CardDescription>Sized by mention frequency · colored by sentiment</CardDescription>
          </div>
          <Badge variant="success" dot>Mostly positive</Badge>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-2 py-2">
            {words.map((w: any, i: number) => (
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
          <CardDescription>Last 30 days · mentions overview</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {[
            { label: "Positive", pct: lastMonth.positive, tone: "bg-success", color: "text-success" },
            { label: "Neutral", pct: lastMonth.neutral, tone: "bg-info", color: "text-info" },
            { label: "Negative", pct: lastMonth.negative, tone: "bg-destructive", color: "text-destructive" },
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
            <CardDescription>Anonymized feedback from active surveys</CardDescription>
          </div>
          <Button variant="ghost" size="sm" className="gap-1 text-[13px]" onClick={() => toast.success("Viewing all comments")}>
            View all <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {comments.map((c: any) => {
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
                <Avatar name={c.author} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-medium text-foreground">{c.author}</span>
                    <span className="text-[11px] text-muted-foreground">· {c.dept} · {c.survey}</span>
                    <Badge variant={toneBadge as any} size="sm" className="ml-auto">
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

function TrendsTab({ stats }: { stats: any }) {
  const trends = stats?.departmentTrends ?? TRENDS;
  const movers = stats?.biggestMovers ?? [
    { dept: "Engineering", delta: 2, tone: "success" as const },
    { dept: "Sales", delta: 1, tone: "success" as const },
    { dept: "Design", delta: 1, tone: "success" as const },
    { dept: "People", delta: 1, tone: "success" as const },
  ];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle>Engagement by department</CardTitle>
            <CardDescription>6-month trend · 4 main departments</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trends} margin={{ left: -20, right: 8, top: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <YAxis domain={[60, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <Tooltip
                  contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="Engineering" stroke="oklch(0.55 0.18 255)" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="Sales" stroke="oklch(0.62 0.15 150)" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="Design" stroke="oklch(0.74 0.16 75)" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="People" stroke="oklch(0.6 0.14 280)" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-[15px]">Biggest movers</CardTitle>
            <CardDescription>Change vs last month</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {movers.map((d: any) => (
              <div key={d.dept} className="flex items-center justify-between rounded-lg border border-border p-3">
                <span className="text-[13px] font-medium text-foreground">{d.dept}</span>
                <Badge variant={d.tone} dot>+{d.delta} pts</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-card to-card">
          <CardHeader className="flex-row items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-indigo-600 text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <CardTitle className="text-[14px]">AI insight</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 pt-0 text-[13px] text-muted-foreground">
            <p><span className="font-medium text-foreground">Engineering</span> has improved 6 pts in 6 months — correlates with the flex-hours pilot launch.</p>
            <p><span className="font-medium text-foreground">Sales</span> remains below org avg. Consider 1:1 cadence review with the Sales manager.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
