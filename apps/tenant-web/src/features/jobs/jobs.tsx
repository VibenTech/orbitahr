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
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { RowActions, RowActionPresets, EntityRowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { useJobs } from "@/hooks/use-entities";
import type { Job, JobStatus } from "@/types";
import { performBulkDelete } from "@/services/crud-dispatcher";
import {
  Bar,
  BarChart,
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
} from "recharts";
import {
  Briefcase,
  Plus,
  Download,
  LayoutTemplate,
  Users,
  Clock,
  Target,
  TrendingUp,
  Star,
  Eye,
  MoreHorizontal,
  ChevronRight,
  FileText,
  Sparkles,
  Building2,
  ArrowUpRight,
  type LucideIcon,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Types + dummy data                                                 */
/* ------------------------------------------------------------------ */

type PipelineStage = "Applied" | "Screening" | "Interview" | "Offer" | "Hired";
type Source = "LinkedIn" | "Referral" | "Website" | "Agency" | "Indeed";

const JOB_STATUS_LABEL: Record<JobStatus, string> = {
  open: "Open",
  "on-hold": "On hold",
  filled: "Filled",
  closed: "Closed",
};

interface Candidate {
  id: string;
  name: string;
  role: string;
  stage: PipelineStage;
  source: Source;
  rating: number; // 0–5
  applied: string;
  score: number; // 0–100
  avatar?: string;
}

interface CandidateCard {
  id: string;
  name: string;
  role: string;
  stage: PipelineStage;
  applied: string;
  score: number;
}

interface JobTemplate {
  id: string;
  title: string;
  department: string;
  seniority: string;
  uses: number;
  updated: string;
  icon: LucideIcon;
  tone: "primary" | "info" | "success" | "warning" | "destructive";
  description: string;
}

const CANDIDATES: Candidate[] = [
  { id: "C-2014", name: "Nadia Rahman", role: "Senior Backend Engineer", stage: "Applied", source: "LinkedIn", rating: 4, applied: "Apr 12, 2026", score: 78 },
  { id: "C-2013", name: "Eli Brooks", role: "Product Designer", stage: "Screening", source: "Referral", rating: 5, applied: "Apr 10, 2026", score: 92 },
  { id: "C-2012", name: "Mara Velez", role: "Account Executive", stage: "Interview", source: "Website", rating: 4, applied: "Apr 8, 2026", score: 85 },
  { id: "C-2011", name: "Jonah Park", role: "Data Scientist", stage: "Interview", source: "Indeed", rating: 3, applied: "Apr 6, 2026", score: 71 },
  { id: "C-2010", name: "Ines Costa", role: "Senior Backend Engineer", stage: "Offer", source: "Referral", rating: 5, applied: "Apr 2, 2026", score: 95 },
  { id: "C-2009", name: "Theo Nakamura", role: "Frontend Engineer", stage: "Hired", source: "LinkedIn", rating: 5, applied: "Mar 28, 2026", score: 88 },
  { id: "C-2008", name: "Yara Haddad", role: "Account Executive", stage: "Applied", source: "Agency", rating: 3, applied: "Mar 24, 2026", score: 64 },
  { id: "C-2007", name: "Felix Adler", role: "DevOps Engineer", stage: "Screening", source: "LinkedIn", rating: 4, applied: "Mar 20, 2026", score: 81 },
  { id: "C-2006", name: "Sana Iqbal", role: "Product Designer", stage: "Interview", source: "Website", rating: 4, applied: "Mar 16, 2026", score: 79 },
  { id: "C-2005", name: "Owen Pierce", role: "Data Scientist", stage: "Offer", source: "Referral", rating: 5, applied: "Mar 12, 2026", score: 90 },
  { id: "C-2004", name: "Lena Brandt", role: "Frontend Engineer", stage: "Applied", source: "Indeed", rating: 4, applied: "Mar 8, 2026", score: 73 },
  { id: "C-2003", name: "Diego Marín", role: "Account Executive", stage: "Hired", source: "Website", rating: 4, applied: "Mar 4, 2026", score: 86 },
];

const PIPELINE_CARDS: CandidateCard[] = [
  { id: "P-1", name: "Nadia Rahman", role: "Sr. Backend Engineer", stage: "Applied", applied: "Apr 12", score: 78 },
  { id: "P-2", name: "Yara Haddad", role: "Account Executive", stage: "Applied", applied: "Apr 9", score: 64 },
  { id: "P-3", name: "Lena Brandt", role: "Frontend Engineer", stage: "Applied", applied: "Apr 7", score: 73 },
  { id: "P-4", name: "Eli Brooks", role: "Product Designer", stage: "Screening", applied: "Apr 10", score: 92 },
  { id: "P-5", name: "Felix Adler", role: "DevOps Engineer", stage: "Screening", applied: "Mar 28", score: 81 },
  { id: "P-6", name: "Mara Velez", role: "Account Executive", stage: "Interview", applied: "Apr 8", score: 85 },
  { id: "P-7", name: "Jonah Park", role: "Data Scientist", stage: "Interview", applied: "Apr 6", score: 71 },
  { id: "P-8", name: "Sana Iqbal", role: "Product Designer", stage: "Interview", applied: "Mar 22", score: 79 },
  { id: "P-9", name: "Ines Costa", role: "Sr. Backend Engineer", stage: "Offer", applied: "Apr 2", score: 95 },
  { id: "P-10", name: "Owen Pierce", role: "Data Scientist", stage: "Offer", applied: "Mar 18", score: 90 },
  { id: "P-11", name: "Theo Nakamura", role: "Frontend Engineer", stage: "Hired", applied: "Mar 12", score: 88 },
  { id: "P-12", name: "Diego Marín", role: "Account Executive", stage: "Hired", applied: "Mar 4", score: 86 },
];

const PIPELINE_STAGES: { key: PipelineStage; tone: "default" | "info" | "warning" | "success" | "emerald" }[] = [
  { key: "Applied", tone: "default" },
  { key: "Screening", tone: "info" },
  { key: "Interview", tone: "warning" },
  { key: "Offer", tone: "success" },
  { key: "Hired", tone: "emerald" },
];

const TEMPLATES: JobTemplate[] = [
  { id: "T1", title: "Senior Backend Engineer", department: "Engineering", seniority: "Senior", uses: 6, updated: "Mar 2026", icon: Building2, tone: "primary", description: "Distributed systems, Go or Java, Kubernetes experience, on-call rotation." },
  { id: "T2", title: "Frontend Engineer", department: "Engineering", seniority: "Mid", uses: 4, updated: "Mar 2026", icon: Building2, tone: "info", description: "React, TypeScript, design-system fluency, accessibility-first mindset." },
  { id: "T3", title: "Product Designer", department: "Design", seniority: "Mid", uses: 3, updated: "Feb 2026", icon: Sparkles, tone: "warning", description: "End-to-end product design, prototyping in Figma, design ops exposure." },
  { id: "T4", title: "Account Executive", department: "Sales", seniority: "Senior", uses: 5, updated: "Feb 2026", icon: Target, tone: "success", description: "Full-cycle SaaS sales, MEDDIC, $1M+ quota, CRM hygiene, demo fluency." },
  { id: "T5", title: "Data Scientist", department: "Engineering", seniority: "Senior", uses: 2, updated: "Jan 2026", icon: TrendingUp, tone: "destructive", description: "ML modelling in Python, feature engineering, A/B testing, MLOps basics." },
  { id: "T6", title: "People Partner", department: "People", seniority: "Mid", uses: 2, updated: "Jan 2026", icon: Users, tone: "primary", description: "Employee relations, performance coaching, comp & benefits fluency." },
];

const FUNNEL_DATA = [
  { stage: "Applied", value: 484, fill: "oklch(0.7 0.04 255)" },
  { stage: "Screening", value: 192, fill: "oklch(0.6 0.14 240)" },
  { stage: "Interview", value: 84, fill: "oklch(0.74 0.16 75)" },
  { stage: "Offer", value: 28, fill: "oklch(0.62 0.15 150)" },
  { stage: "Hired", value: 22, fill: "oklch(0.55 0.18 255)" },
];

const TTF_TREND = [
  { m: "Nov", v: 36 },
  { m: "Dec", v: 34 },
  { m: "Jan", v: 38 },
  { m: "Feb", v: 30 },
  { m: "Mar", v: 28 },
  { m: "Apr", v: 32 },
];

const HIRES_BY_SOURCE = [
  { name: "LinkedIn", value: 11, fill: "oklch(0.55 0.18 255)" },
  { name: "Referral", value: 8, fill: "oklch(0.62 0.15 150)" },
  { name: "Website", value: 6, fill: "oklch(0.74 0.16 75)" },
  { name: "Agency", value: 3, fill: "oklch(0.6 0.14 240)" },
  { name: "Indeed", value: 5, fill: "oklch(0.6 0.14 280)" },
];

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const jobStatusVariant: Record<JobStatus, "success" | "warning" | "secondary" | "destructive"> = {
  open: "success",
  "on-hold": "warning",
  filled: "secondary",
  closed: "destructive",
};

function fmtDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function ttfDays(iso: string): number {
  if (!iso) return 0;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return 0;
  return Math.max(0, Math.round((Date.now() - d.getTime()) / 86400000));
}

const stageVariant: Record<PipelineStage, "default" | "info" | "warning" | "success" | "emerald"> = {
  Applied: "default",
  Screening: "info",
  Interview: "warning",
  Offer: "success",
  Hired: "emerald",
};

const sourceVariant: Record<Source, "default" | "info" | "success" | "warning" | "secondary"> = {
  LinkedIn: "info",
  Referral: "success",
  Website: "default",
  Agency: "secondary",
  Indeed: "warning",
};

function StarRating({ value }: { value: number }) {
  return (
    <div className="inline-flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={cn(
            "h-3.5 w-3.5",
            i < value ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30",
          )}
        />
      ))}
    </div>
  );
}

function ScoreChip({ value }: { value: number }) {
  const tone =
    value >= 90
      ? "bg-success/10 text-success"
      : value >= 75
        ? "bg-primary/10 text-primary"
        : value >= 60
          ? "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning"
          : "bg-secondary text-muted-foreground";
  return (
    <span
      className={cn(
        "inline-flex h-6 min-w-[2.25rem] items-center justify-center rounded-md px-1.5 text-xs font-semibold tabular-nums",
        tone,
      )}
    >
      {value}
    </span>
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
      <div
        className={cn("h-full rounded-full transition-all", toneClass[tone])}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Module                                                             */
/* ------------------------------------------------------------------ */

export function JobsModule() {
  // ─── TanStack Query data ────────────────────────────────────
  const { items: jobs, isLoading } = useJobs();

  // ─── KPI stats (computed from live data) ────────────────────
  const openPositions = jobs
    .filter((j) => j.status === "open")
    .reduce((sum, j) => sum + (j.openings || 0), 0);
  const totalApplicants = jobs.reduce((sum, j) => sum + (j.applicants || 0), 0);
  const avgTtf = jobs.length > 0
    ? Math.round(jobs.reduce((sum, j) => sum + ttfDays(j.postedDate), 0) / jobs.length)
    : 0;
  const filledCount = jobs.filter((j) => j.status === "filled").length;
  const offerRate = jobs.length > 0 ? Math.round((filledCount / jobs.length) * 100) : 0;

  return (
    <ModuleScaffold>
      <PageHeader
        title="Jobs"
        description={`${jobs.length} open positions and pipelines`}
        icon={<Briefcase className="h-5 w-5" />}
        breadcrumbs={[{ label: "Hiring" }, { label: "Jobs" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Job templates opened")}>
              <LayoutTemplate className="h-4 w-4" /> Templates
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("jobs")}>
              <Download className="h-4 w-4" /> Export
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-job")}>
              <Plus className="h-4 w-4" /> New job
            </Button>
          </React.Fragment>
        }
      />

      {/* KPI row — computed from live data */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Open Positions"
          value={isLoading ? "—" : openPositions}
          change={3}
          changeLabel="vs last mo"
          icon={Briefcase}
          tone="primary"
          trend={[9, 11, 10, 12, 13, 14]}
        />
        <StatCard
          label="Active Candidates"
          value={isLoading ? "—" : totalApplicants}
          change={12}
          changeLabel="vs last mo"
          icon={Users}
          tone="info"
          trend={[120, 138, 142, 165, 172, 186]}
        />
        <StatCard
          label="Avg Time-to-Fill"
          value={isLoading ? "—" : `${avgTtf}d`}
          change={-4}
          changeLabel="vs last mo"
          icon={Clock}
          tone="warning"
          trend={[36, 38, 34, 30, 28, 32]}
        />
        <StatCard
          label="Offer Rate"
          value={isLoading ? "—" : `${offerRate}%`}
          change={2}
          changeLabel="vs last mo"
          icon={Target}
          tone="success"
          trend={[18, 19, 21, 20, 22, 24]}
        />
      </div>

      <Tabs defaultValue="pipeline" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="pipeline" className="gap-1.5">
            <Users className="h-4 w-4" /> Pipeline
          </TabsTrigger>
          <TabsTrigger value="roles" className="gap-1.5">
            <Briefcase className="h-4 w-4" /> Open Roles
          </TabsTrigger>
          <TabsTrigger value="candidates" className="gap-1.5">
            <Users className="h-4 w-4" /> Candidates
          </TabsTrigger>
          <TabsTrigger value="templates" className="gap-1.5">
            <LayoutTemplate className="h-4 w-4" /> Templates
          </TabsTrigger>
          <TabsTrigger value="reports" className="gap-1.5">
            <TrendingUp className="h-4 w-4" /> Reports
          </TabsTrigger>
        </TabsList>

        {/* Pipeline Kanban */}
        <TabsContent value="pipeline">
          <PipelineBoard />
        </TabsContent>

        {/* Open Roles table */}
        <TabsContent value="roles">
          <OpenRolesTable jobs={jobs} isLoading={isLoading} />
        </TabsContent>

        {/* Candidates table */}
        <TabsContent value="candidates">
          <CandidatesTable />
        </TabsContent>

        {/* Templates grid */}
        <TabsContent value="templates">
          <TemplatesGrid />
        </TabsContent>

        {/* Reports */}
        <TabsContent value="reports">
          <ReportsView />
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/*  Pipeline Kanban                                                    */
/* ------------------------------------------------------------------ */

function PipelineBoard() {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <div>
          <CardTitle>Hiring Pipeline</CardTitle>
          <CardDescription>Drag-and-drop stages · 12 active candidates this cycle</CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" /> Live
          </Badge>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("AI ranking candidates…")}>
            <Sparkles className="h-4 w-4" /> AI rank
          </Button>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="flex gap-4 overflow-x-auto scrollbar-thin pb-2">
          {PIPELINE_STAGES.map((col) => {
            const cards = PIPELINE_CARDS.filter((c) => c.stage === col.key);
            return (
              <div
                key={col.key}
                className="flex w-[280px] shrink-0 flex-col rounded-xl border border-border bg-muted/30 p-3"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <Badge variant={col.tone} dot>
                      {col.key}
                    </Badge>
                  </div>
                  <span className="text-xs font-medium tabular-nums text-muted-foreground">
                    {cards.length}
                  </span>
                </div>
                <div className="flex flex-col gap-2.5">
                  {cards.map((c) => (
                    <PipelineCard key={c.id} card={c} />
                  ))}
                  {cards.length === 0 && (
                    <div className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
                      No candidates
                    </div>
                  )}
                </div>
                <button
                  onClick={() => toast.success("Add candidate opened")}
                  className="mt-2.5 flex items-center justify-center gap-1 rounded-lg border border-dashed border-border py-2 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                >
                  <Plus className="h-3.5 w-3.5" /> Add candidate
                </button>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

function PipelineCard({ card }: { card: CandidateCard }) {
  return (
    <div className="group rounded-lg border border-border bg-card p-3 shadow-premium transition-all hover:shadow-premium-lg hover:border-primary/30 cursor-pointer">
      <div className="flex items-start gap-2.5">
        <Avatar name={card.name} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-foreground">{card.name}</p>
          <p className="truncate text-[11px] text-muted-foreground">{card.role}</p>
        </div>
        <ScoreChip value={card.score} />
      </div>
      <div className="mt-2.5 flex items-center justify-between border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
        <button
          onClick={() => openActionById("create-interview")}
          className="inline-flex items-center gap-1 hover:text-primary"
        >
          <Clock className="h-3 w-3" /> {card.applied}
        </button>
        <button
          onClick={() => toast.success(`Opening ${card.name}'s profile…`)}
          className="opacity-0 transition-opacity group-hover:opacity-100"
        >
          <MoreHorizontal className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Open Roles table                                                   */
/* ------------------------------------------------------------------ */

function OpenRolesTable({ jobs, isLoading }: { jobs: Job[]; isLoading: boolean }) {
  const JOB_TYPE_LABEL: Record<string, string> = {
    FULL_TIME: "Full-time",
    PART_TIME: "Part-time",
    CONTRACT: "Contract",
    INTERNSHIP: "Internship",
    FREELANCE: "Freelance",
    "full-time": "Full-time",
    contract: "Contract",
    intern: "Internship",
  };
  const JOB_TYPE_TONE: Record<string, "default" | "info" | "warning" | "success" | "secondary"> = {
    FULL_TIME: "default",
    PART_TIME: "info",
    CONTRACT: "warning",
    INTERNSHIP: "success",
    FREELANCE: "secondary",
    "full-time": "default",
    contract: "warning",
    intern: "success",
  };
  const normType = (t?: string) => (t ?? "FULL_TIME").toUpperCase().replace("-", "_");
  const money = (n?: number) =>
    n == null ? "—" : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
  const columns: Column<Job>[] = [
    {
      key: "title",
      header: "Job title",
      width: "minmax(240px,1.4fr)",
      sortValue: (r) => r.title,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15">
            <Briefcase className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate font-medium text-foreground">{r.title}</p>
            <p className="font-mono text-[11px] text-muted-foreground">{r.id}</p>
          </div>
        </div>
      ),
    },
    {
      key: "department",
      header: "Department",
      width: "140px",
      sortValue: (r) => r.department,
      cell: (r) => <Badge variant="outline">{r.department}</Badge>,
    },
    {
      key: "location",
      header: "Location",
      width: "160px",
      sortValue: (r) => r.location ?? "",
      cell: (r) => <span className="text-[13px] text-muted-foreground">{r.location ?? "—"}</span>,
    },
    {
      key: "type",
      header: "Type",
      width: "120px",
      sortValue: (r) => normType(r.type),
      cell: (r) => (
        <Badge variant={JOB_TYPE_TONE[normType(r.type)] ?? "secondary"} size="sm">
          {JOB_TYPE_LABEL[normType(r.type)] ?? r.type}
        </Badge>
      ),
    },
    {
      key: "isRemote",
      header: "Remote",
      width: "90px",
      align: "center",
      sortValue: (r) => (r.isRemote ? 1 : 0),
      cell: (r) =>
        r.isRemote ? (
          <Badge variant="success" size="sm" dot>Yes</Badge>
        ) : (
          <Badge variant="secondary" size="sm">No</Badge>
        ),
    },
    {
      key: "salaryMin",
      header: "Salary Min",
      align: "right",
      width: "120px",
      sortValue: (r) => r.salaryMin ?? 0,
      cell: (r) => <span className="tabular-nums text-[12px] text-muted-foreground">{money(r.salaryMin)}</span>,
    },
    {
      key: "salaryMax",
      header: "Salary Max",
      align: "right",
      width: "120px",
      sortValue: (r) => r.salaryMax ?? 0,
      cell: (r) => <span className="tabular-nums text-[12px] font-medium text-foreground">{money(r.salaryMax)}</span>,
    },
    {
      key: "experienceLevel",
      header: "Experience",
      width: "140px",
      sortValue: (r) => r.experienceLevel ?? r.level ?? "",
      cell: (r) => (
        <Badge variant="info" size="sm">{r.experienceLevel ?? r.level ?? "—"}</Badge>
      ),
    },
    {
      key: "deadline",
      header: "Deadline",
      width: "120px",
      sortValue: (r) => r.deadline ?? "",
      cell: (r) =>
        r.deadline ? (
          <span className="text-[13px] tabular-nums text-muted-foreground">{fmtDate(r.deadline)}</span>
        ) : (
          <span className="text-[12px] text-muted-foreground">— open —</span>
        ),
    },
    {
      key: "createdById",
      header: "Created By",
      width: "160px",
      sortValue: (r) => r.createdById ?? r.hiringManager ?? "",
      cell: (r) => (
        <div className="flex items-center gap-2">
          <Avatar name={r.hiringManager ?? r.createdById ?? "—"} size="xs" />
          <span className="truncate text-[13px]">{r.hiringManager ?? r.createdById ?? "—"}</span>
        </div>
      ),
    },
    {
      key: "openings",
      header: "Openings",
      width: "90px",
      align: "right",
      sortValue: (r) => r.openings ?? 0,
      cell: (r) => <span className="tabular-nums font-medium">{r.openings ?? 0}</span>,
    },
    {
      key: "applicants",
      header: "Applicants",
      width: "110px",
      align: "right",
      sortValue: (r) => r.applicants ?? 0,
      cell: (r) => (
        <span className="tabular-nums">
          <span className="font-medium">{r.applicants ?? 0}</span>
          <span className="ml-1 text-xs text-muted-foreground">cand.</span>
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      width: "120px",
      sortValue: (r) => r.status,
      cell: (r) => <Badge variant={jobStatusVariant[r.status]} dot>{JOB_STATUS_LABEL[r.status]}</Badge>,
    },
    {
      key: "postedDate",
      header: "Posted",
      width: "120px",
      sortValue: (r) => r.postedDate ?? "",
      cell: (r) => <span className="text-[13px] text-muted-foreground">{fmtDate(r.postedDate)}</span>,
    },
    {
      key: "actions",
      header: "",
      width: "80px",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <EntityRowActions
            entity="jobs"
            id={r.id}
            name={r.title}
            editActionId="create-job"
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

  if (jobs.length === 0) {
    return (
      <EmptyState
        icon={Briefcase}
        title="No jobs found"
        description="Open positions will appear here. Create a new job to get started."
        primaryLabel="New job"
        primaryAction={() => openActionById("create-job")}
      />
    );
  }

  return (
    <DataTable<Job>
      columns={columns}
      data={jobs}
      getRowId={(r) => r.id}
      searchPlaceholder="Search roles, departments, managers..."
      searchKeys={["title", "department", "hiringManager", "id", "type", "createdById", "experienceLevel", "location"]}
      defaultSort={{ key: "postedDate", dir: "desc" }}
      bulkActions={[
        { label: "Publish", onClick: (sel) => toast.success(`${sel.length} job${sel.length > 1 ? "s" : ""} published`) },
        {
          label: "Delete",
          variant: "destructive" as const,
          onClick: async (sel) => {
            await performBulkDelete("jobs", sel.map((r) => r.id));
          },
        },
        { label: "Export", onClick: () => quickExport("jobs") },
      ]}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Candidates table                                                   */
/* ------------------------------------------------------------------ */

function CandidatesTable() {
  const columns: Column<Candidate>[] = [
    {
      key: "name",
      header: "Candidate",
      width: "minmax(220px,1.3fr)",
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-medium text-foreground">{r.name}</p>
            <p className="font-mono text-[11px] text-muted-foreground">{r.id}</p>
          </div>
        </div>
      ),
    },
    {
      key: "role",
      header: "Applied for",
      width: "minmax(200px,1fr)",
      sortValue: (r) => r.role,
      cell: (r) => (
        <div className="flex items-center gap-2">
          <Briefcase className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="truncate text-[13px]">{r.role}</span>
        </div>
      ),
    },
    {
      key: "stage",
      header: "Stage",
      width: "130px",
      sortValue: (r) => r.stage,
      cell: (r) => <Badge variant={stageVariant[r.stage]} dot>{r.stage}</Badge>,
    },
    {
      key: "source",
      header: "Source",
      width: "120px",
      sortValue: (r) => r.source,
      cell: (r) => <Badge variant={sourceVariant[r.source]}>{r.source}</Badge>,
    },
    {
      key: "rating",
      header: "Rating",
      width: "130px",
      align: "center",
      sortValue: (r) => r.rating,
      cell: (r) => <StarRating value={r.rating} />,
    },
    {
      key: "score",
      header: "Score",
      width: "90px",
      align: "right",
      sortValue: (r) => r.score,
      cell: (r) => <ScoreChip value={r.score} />,
    },
    {
      key: "applied",
      header: "Applied",
      width: "130px",
      sortValue: (r) => r.applied,
      cell: (r) => <span className="text-[13px] text-muted-foreground">{r.applied}</span>,
    },
    {
      key: "actions",
      header: "",
      width: "80px",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Schedule interview"
            onClick={() => openActionById("create-interview")}
            title="Schedule interview"
          >
            <Eye className="h-4 w-4" />
          </Button>
          <RowActions items={RowActionPresets.approveReject()} />
        </div>
      ),
    },
  ];

  return (
    <DataTable<Candidate>
      columns={columns}
      data={CANDIDATES}
      getRowId={(r) => r.id}
      searchPlaceholder="Search candidates, roles, sources..."
      searchKeys={["name", "role", "source", "id"]}
      defaultSort={{ key: "score", dir: "desc" }}
      bulkActions={[
        { label: "Advance stage", onClick: (sel) => toast.success(`${sel.length} candidate${sel.length > 1 ? "s" : ""} advanced`) },
        { label: "Send message", onClick: (sel) => toast.success(`Message composer opened for ${sel.length} candidate${sel.length > 1 ? "s" : ""}`) },
        { label: "Export", onClick: () => quickExport("candidates") },
      ]}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Templates grid                                                     */
/* ------------------------------------------------------------------ */

function TemplatesGrid() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {TEMPLATES.map((t) => {
        const Icon = t.icon;
        const toneClass: Record<string, string> = {
          primary: "bg-primary/10 text-primary ring-primary/15",
          info: "bg-info/10 text-info ring-info/20",
          success: "bg-success/10 text-success ring-success/20",
          warning: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
          destructive: "bg-destructive/10 text-destructive ring-destructive/20",
        };
        return (
          <Card key={t.id} interactive className="flex flex-col">
            <CardHeader className="flex-row items-start gap-3">
              <div
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1",
                  toneClass[t.tone],
                )}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <CardTitle className="truncate text-[15px]">{t.title}</CardTitle>
                </div>
                <CardDescription className="mt-0.5 flex items-center gap-1.5">
                  <Building2 className="h-3 w-3" /> {t.department}
                  <span className="text-muted-foreground/50">·</span>
                  {t.seniority}
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="flex-1 pt-0">
              <p className="text-[13px] leading-snug text-muted-foreground">{t.description}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Badge variant="outline" size="sm">
                  <FileText className="h-3 w-3" /> {t.uses} uses
                </Badge>
                <Badge variant="secondary" size="sm">Updated {t.updated}</Badge>
              </div>
            </CardContent>
            <CardFooter className="justify-between border-t border-border/60 pt-4">
              <Button variant="ghost" size="sm" className="gap-1.5 text-[13px]" onClick={() => toast.success(`Previewing ${t.title} template…`)}>
                Preview <ChevronRight className="h-3.5 w-3.5" />
              </Button>
              <Button variant="subtle" size="sm" className="gap-1.5" onClick={() => openActionById("create-job")}>
                <Plus className="h-3.5 w-3.5" /> Use template
              </Button>
            </CardFooter>
          </Card>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Reports                                                            */
/* ------------------------------------------------------------------ */

function ReportsView() {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Funnel by stage */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Funnel by stage</CardTitle>
            <CardDescription>Candidate volume across the pipeline (last 90 days)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={FUNNEL_DATA} layout="vertical" margin={{ left: 8, right: 24, top: 8 }}>
                  <defs>
                    {FUNNEL_DATA.map((d, i) => (
                      <linearGradient key={i} id={`funnel-${i}`} x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor={d.fill} stopOpacity={0.85} />
                        <stop offset="100%" stopColor={d.fill} stopOpacity={0.6} />
                      </linearGradient>
                    ))}
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <YAxis dataKey="stage" type="category" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} width={90} />
                  <Tooltip
                    cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                    contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                  />
                  <Bar dataKey="value" radius={[0, 6, 6, 0]} maxBarSize={28}>
                    {FUNNEL_DATA.map((d, i) => (
                      <Cell key={i} fill={`url(#funnel-${i})`} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 grid grid-cols-5 gap-3 border-t border-border pt-4">
              {FUNNEL_DATA.map((d) => {
                const pct = Math.round((d.value / FUNNEL_DATA[0].value) * 100);
                return (
                  <div key={d.stage} className="text-center">
                    <p className="text-[11px] text-muted-foreground">{d.stage}</p>
                    <p className="mt-0.5 text-lg font-semibold tabular-nums">{d.value}</p>
                    <p className="text-[11px] text-muted-foreground">{pct}%</p>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Hires by source donut */}
        <Card>
          <CardHeader>
            <CardTitle>Hires by source</CardTitle>
            <CardDescription>22 hires this quarter</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="relative h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={HIRES_BY_SOURCE}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="62%"
                    outerRadius="100%"
                    paddingAngle={2}
                    stroke="var(--card)"
                    strokeWidth={2}
                  >
                    {HIRES_BY_SOURCE.map((d, i) => (
                      <Cell key={i} fill={d.fill} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-2xl font-semibold tabular-nums">22</span>
                <span className="text-[11px] text-muted-foreground">hires</span>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-2">
              {HIRES_BY_SOURCE.map((d) => (
                <div key={d.name} className="flex items-center justify-between text-[13px]">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.fill }} />
                    {d.name}
                  </span>
                  <span className="font-medium tabular-nums">{d.value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Time-to-fill trend */}
      <Card>
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle>Time-to-fill trend</CardTitle>
            <CardDescription>Average days to fill open roles · last 6 months</CardDescription>
          </div>
          <Badge variant="success" dot>
            <ArrowUpRight className="h-3 w-3" /> −4d vs Nov
          </Badge>
        </CardHeader>
        <CardContent>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={TTF_TREND} margin={{ left: -16, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="ttfGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }} />
                <Area
                  type="monotone"
                  dataKey="v"
                  stroke="oklch(0.55 0.18 255)"
                  strokeWidth={2.5}
                  fill="url(#ttfGrad)"
                  dot={{ r: 3, fill: "oklch(0.55 0.18 255)" }}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-4 border-t border-border pt-4">
            <div>
              <p className="text-[13px] text-muted-foreground">Avg (6mo)</p>
              <p className="mt-0.5 text-xl font-semibold tabular-nums">33d</p>
            </div>
            <div>
              <p className="text-[13px] text-muted-foreground">Best month</p>
              <p className="mt-0.5 text-xl font-semibold tabular-nums text-success">28d</p>
            </div>
            <div>
              <p className="text-[13px] text-muted-foreground">Target</p>
              <p className="mt-0.5 text-xl font-semibold tabular-nums">30d</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
