"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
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
import type { Column } from "@/components/shared/data-table";
import { cn } from "@/lib/utils";
import { useMoney } from "@/hooks/use-money";
import { openActionById } from "@/lib/orbita/action-registry";
import { useCan } from "@/hooks/use-permission";
import { openConfirm } from "@/lib/orbita/modal-store";
import { EntityRowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { exportRowsToCsv } from "@/lib/csv-export";
import { useJobs, useJobApplications, useJobTemplates } from "@/hooks/use-entities";
import { applyJobTemplate, updateStatus, jobApplicationService, jobService } from "@/services/crud";
import type { Job, JobApplication, JobTemplate, ApplicationStatus } from "@/types";
import { JobTemplateFormDialog } from "./job-template-form-dialog";
import {
  DndContext, DragOverlay, useDraggable, useDroppable,
  PointerSensor, useSensor, useSensors, closestCorners,
  type DragEndEvent, type DragStartEvent,
} from "@dnd-kit/core";
import {
  Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, Cell, Pie, PieChart,
} from "recharts";
import {
  Briefcase, Plus, Download, LayoutTemplate, Users, Clock, Target, TrendingUp,
  MoreHorizontal, ChevronRight, Sparkles, ArrowDownWideNarrow, Building2, Settings2, Trash2, Check,
  type LucideIcon,
  FileText,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const JOB_STATUS_LABEL: Record<string, string> = {
  open: "Open",
  "on-hold": "On hold",
  filled: "Filled",
  closed: "Closed",
};

const jobStatusVariant: Record<string, "success" | "warning" | "secondary" | "destructive"> = {
  open: "success",
  "on-hold": "warning",
  filled: "secondary",
  closed: "destructive",
};

const PIPELINE_STAGES: { key: ApplicationStatus; label: string; tone: "default" | "info" | "warning" | "success" | "emerald" }[] = [
  { key: "APPLIED", label: "Applied", tone: "default" },
  { key: "SCREENING", label: "Screening", tone: "info" },
  { key: "INTERVIEW", label: "Interview", tone: "warning" },
  { key: "OFFER", label: "Offer", tone: "success" },
  { key: "HIRED", label: "Hired", tone: "emerald" },
];

const stageVariant: Record<string, "default" | "info" | "warning" | "success" | "emerald" | "destructive"> = {
  APPLIED: "default",
  SCREENING: "info",
  INTERVIEW: "warning",
  OFFER: "success",
  HIRED: "emerald",
  REJECTED: "destructive",
};

const sourceVariant: Record<string, "default" | "info" | "success" | "warning" | "secondary"> = {
  LinkedIn: "info",
  Referral: "success",
  Website: "default",
  Agency: "secondary",
  Indeed: "warning",
};

function fmtDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** Average days from posting to hire, or null before the first hire. */
function averageTimeToFill(jobs: Job[], hired: JobApplication[]): number | null {
  const posted = new Map(jobs.map((j) => [j.id, j.postedDate]));
  const days = hired.flatMap((a) => {
    const from = posted.get(a.jobId);
    return from && a.hiredAt ? [daysBetween(from, a.hiredAt)] : [];
  });
  return days.length > 0 ? Math.round(days.reduce((s, d) => s + d, 0) / days.length) : null;
}

function daysBetween(a: string, b: string): number {
  return Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000));
}

function ScoreChip({ value }: { value: number | null | undefined }) {
  if (value == null) return <span className="text-[11px] text-muted-foreground">—</span>;
  const tone =
    value >= 90 ? "bg-success/10 text-success"
      : value >= 75 ? "bg-primary/10 text-primary"
        : value >= 60 ? "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning"
          : "bg-secondary text-muted-foreground";
  return (
    <span className={cn("inline-flex h-6 min-w-[2.25rem] items-center justify-center rounded-md px-1.5 text-xs font-semibold tabular-nums", tone)}>
      {value}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Module                                                             */
/* ------------------------------------------------------------------ */

export function JobsModule() {
  const [tab, setTab] = React.useState("pipeline");
  const canExport = useCan("job", "export");
  const canCreate = useCan("job", "create");

  // ─── TanStack Query data ────────────────────────────────────
  const { items: jobs, isLoading } = useJobs();
  const { items: applications, isLoading: applicationsLoading } = useJobApplications();
  const { items: templates, isLoading: templatesLoading } = useJobTemplates();

  // ─── KPI stats (computed from live data) ────────────────────
  const openJobs = (jobs as Job[]).filter((j) => j.status === "open");
  const openPositions = openJobs.reduce((sum, j) => sum + (j.openings || 0), 0);
  const activeCandidates = (applications as JobApplication[]).filter((a) => a.stage !== "HIRED" && a.stage !== "REJECTED").length;
  const hiredApps = (applications as JobApplication[]).filter((a) => a.stage === "HIRED");
  const avgTtf = averageTimeToFill(jobs as Job[], hiredApps);
  const offerRate = applications.length > 0
    ? Math.round(((applications as JobApplication[]).filter((a) => a.stage === "OFFER" || a.stage === "HIRED").length / applications.length) * 100)
    : 0;

  return (
    <ModuleScaffold>
      <PageHeader
        title="Jobs"
        description={`${jobs.length} ${jobs.length === 1 ? "job" : "jobs"} and their candidate pipelines`}
        icon={<Briefcase className="h-5 w-5" />}
        breadcrumbs={[{ label: "Hiring" }, { label: "Jobs" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setTab("templates")}>
              <LayoutTemplate className="h-4 w-4" /> Templates
            </Button>
            {canExport && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => exportJobsCsv(jobs as Job[])}>
                <Download className="h-4 w-4" /> Export
              </Button>
            )}
            {canCreate && (
              <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-job")}>
                <Plus className="h-4 w-4" /> New job
              </Button>
            )}
          </React.Fragment>
        }
      />

      {/* KPI row — computed from live data */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Open Positions" value={isLoading ? "—" : openPositions} icon={Briefcase} tone="primary" />
        <StatCard label="Active Candidates" value={applicationsLoading ? "—" : activeCandidates} icon={Users} tone="info" />
        <StatCard label="Avg Time-to-Fill" value={isLoading ? "—" : `${avgTtf === null ? "—" : `${avgTtf}d`}`} icon={Clock} tone="warning" />
        <StatCard label="Offer Rate" value={applicationsLoading ? "—" : `${offerRate}%`} icon={Target} tone="success" />
      </div>

      <Tabs value={tab} onValueChange={setTab} className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="pipeline" className="gap-1.5"><Users className="h-4 w-4" /> Pipeline</TabsTrigger>
          <TabsTrigger value="roles" className="gap-1.5"><Briefcase className="h-4 w-4" /> Open Roles</TabsTrigger>
          <TabsTrigger value="candidates" className="gap-1.5"><Users className="h-4 w-4" /> Candidates</TabsTrigger>
          <TabsTrigger value="templates" className="gap-1.5"><LayoutTemplate className="h-4 w-4" /> Templates</TabsTrigger>
          <TabsTrigger value="reports" className="gap-1.5"><TrendingUp className="h-4 w-4" /> Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="pipeline">
          <PipelineBoard applications={applications as JobApplication[]} isLoading={applicationsLoading} />
        </TabsContent>

        <TabsContent value="roles">
          <OpenRolesTable jobs={jobs as Job[]} isLoading={isLoading} />
        </TabsContent>

        <TabsContent value="candidates">
          <CandidatesTable applications={applications as JobApplication[]} isLoading={applicationsLoading} />
        </TabsContent>

        <TabsContent value="templates">
          <TemplatesGrid templates={templates as JobTemplate[]} isLoading={templatesLoading} />
        </TabsContent>

        <TabsContent value="reports">
          <ReportsView jobs={jobs as Job[]} applications={applications as JobApplication[]} />
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

function exportJobsCsv(jobs: Job[]) {
  if (jobs.length === 0) {
    toast.error("No jobs to export");
    return;
  }
  exportRowsToCsv(
    "jobs",
    [
      { header: "Title", value: (r: Job) => r.title },
      { header: "Department", value: (r: Job) => r.department ?? "" },
      { header: "Location", value: (r: Job) => r.location ?? "" },
      { header: "Type", value: (r: Job) => r.type },
      { header: "Remote", value: (r: Job) => (r.isRemote ? "Yes" : "No") },
      { header: "Salary Min", value: (r: Job) => r.salaryMin ?? "" },
      { header: "Salary Max", value: (r: Job) => r.salaryMax ?? "" },
      { header: "Level", value: (r: Job) => r.experienceLevel ?? r.level ?? "" },
      { header: "Openings", value: (r: Job) => r.openings ?? 0 },
      { header: "Applicants", value: (r: Job) => r.applicants ?? 0 },
      { header: "Status", value: (r: Job) => JOB_STATUS_LABEL[r.status] ?? r.status },
      { header: "Posted", value: (r: Job) => r.postedDate ?? "" },
    ],
    jobs,
  );
  toast.success(`${jobs.length} job(s) exported`);
}

/* ------------------------------------------------------------------ */
/*  Pipeline Kanban — real drag-and-drop, persisted server-side        */
/* ------------------------------------------------------------------ */

function PipelineBoard({ applications, isLoading }: { applications: JobApplication[]; isLoading: boolean }) {
  const queryClient = useQueryClient();
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const canEdit = useCan("job", "edit");
  const [sortedByScore, setSortedByScore] = React.useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const visible = applications.filter((a) => a.stage !== "REJECTED");

  const handleDragStart = (e: DragStartEvent) => setActiveId(e.active.id as string);

  const handleDragEnd = async (e: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = e;
    if (!over) return;
    const appId = active.id as string;
    const targetStage = over.id as ApplicationStatus;
    const current = applications.find((a) => a.id === appId);
    if (!current || current.stage === targetStage) return;

    try {
      await jobApplicationService.update(appId, { stage: targetStage } as unknown as Partial<JobApplication>);
      queryClient.invalidateQueries({ queryKey: ["jobApplications"] });
      toast.success(`Moved to ${PIPELINE_STAGES.find((s) => s.key === targetStage)?.label ?? targetStage}`);
    } catch (err) {
      toast.error((err instanceof Error ? err.message : undefined) ?? "Failed to move candidate");
    }
  };

  const activeCard = activeId ? applications.find((a) => a.id === activeId) : null;

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between max-sm:flex-wrap max-sm:gap-y-3">
        <div>
          <CardTitle>Hiring Pipeline</CardTitle>
          <CardDescription>{canEdit && "Drag-and-drop stages · "}{visible.length} candidate{visible.length === 1 ? "" : "s"} this cycle</CardDescription>
        </div>
        <div className="flex max-sm:flex-wrap items-center gap-2">
          <Badge variant="outline" className="gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" /> Live
          </Badge>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            aria-pressed={sortedByScore}
            onClick={() => setSortedByScore((v) => !v)}
          >
            <ArrowDownWideNarrow className="h-4 w-4" /> {sortedByScore ? "Sorted by score" : "Sort by score"}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
          </div>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
            <div className="flex gap-4 overflow-x-auto scrollbar-thin pb-2">
              {PIPELINE_STAGES.map((col) => {
                let cards = visible.filter((a) => a.stage === col.key);
                if (sortedByScore) cards = [...cards].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
                return <PipelineColumn key={col.key} col={col} cards={cards} />;
              })}
            </div>
            <DragOverlay>
              {activeCard && <PipelineCard card={activeCard} isDragging />}
            </DragOverlay>
          </DndContext>
        )}
      </CardContent>
    </Card>
  );
}

function PipelineColumn({
  col,
  cards,
}: {
  col: { key: ApplicationStatus; label: string; tone: "default" | "info" | "warning" | "success" | "emerald" };
  cards: JobApplication[];
}) {
  const { setNodeRef, isOver } = useDroppable({ id: col.key });
  const canEdit = useCan("job", "edit");
  return (
    <div className="flex w-[280px] shrink-0 flex-col rounded-xl border border-border bg-muted/30 p-3">
      <div className="mb-3 flex items-center justify-between px-1">
        <Badge variant={col.tone} dot>{col.label}</Badge>
        <span className="text-xs font-medium tabular-nums text-muted-foreground">{cards.length}</span>
      </div>
      <div ref={setNodeRef} className={cn("flex min-h-[80px] flex-col gap-2.5 rounded-lg transition-colors", isOver && "bg-primary/5 ring-1 ring-primary/30")}>
        {cards.map((c) => <DraggablePipelineCard key={c.id} card={c} />)}
        {cards.length === 0 && (
          <div className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
            No candidates
          </div>
        )}
      </div>
      {canEdit && (
        <button
          onClick={() => openActionById("create-job-application", { initialValues: { stage: col.key } })}
          className="mt-2.5 flex items-center justify-center gap-1 rounded-lg border border-dashed border-border py-2 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
        >
          <Plus className="h-3.5 w-3.5" /> Add candidate
        </button>
      )}
    </div>
  );
}

function DraggablePipelineCard({ card }: { card: JobApplication }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: card.id, disabled: !useCan("job", "edit") });
  return (
    <div ref={setNodeRef} {...attributes} {...listeners} className={cn(isDragging && "opacity-40")}>
      <PipelineCard card={card} />
    </div>
  );
}

function PipelineCard({ card, isDragging }: { card: JobApplication; isDragging?: boolean }) {
  const canEdit = useCan("job", "edit");
  const canReject = useCan("job", "approve") && canEdit;
  const canSchedule = useCan("interviews", "create");
  return (
    <div className={cn(
      "group rounded-lg border border-border bg-card p-3 shadow-premium transition-all hover:shadow-premium-lg hover:border-primary/30",
      canEdit && "cursor-grab active:cursor-grabbing",
      isDragging && "rotate-2 shadow-premium-lg",
    )}>
      <div className="flex items-start gap-2.5">
        <EmployeeAvatar name={card.candidateName} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-foreground">{card.candidateName}</p>
          <p className="truncate text-[11px] text-muted-foreground">{card.jobTitle}</p>
        </div>
        <ScoreChip value={card.score} />
      </div>
      <div className="mt-2.5 flex items-center justify-between border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
        <button
          onClick={() => openActionById("create-interview", { initialValues: { candidateName: card.candidateName, jobId: card.jobId } })}
          disabled={!canSchedule}
          className="inline-flex items-center gap-1 enabled:hover:text-primary"
        >
          <Clock className="h-3 w-3" /> {fmtDate(card.appliedDate)}
        </button>
        {canReject && (
          <button
            onClick={() =>
              openConfirm({
                title: `Reject ${card.candidateName}?`,
                description: "They'll be removed from the active pipeline.",
                tone: "destructive",
                confirmLabel: "Reject",
                onConfirm: async () => { await updateStatus(jobApplicationService, card.id, "REJECTED").catch(() => undefined); },
              })
            }
            className="opacity-0 transition-opacity group-hover:opacity-100 hover:text-destructive"
          >
            <MoreHorizontal className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Open Roles table                                                   */
/* ------------------------------------------------------------------ */

function OpenRolesTable({ jobs, isLoading }: { jobs: Job[]; isLoading: boolean }) {
  const canCreate = useCan("job", "create");
  const canEdit = useCan("job", "edit");
  const canExport = useCan("job", "export");
  const queryClient = useQueryClient();
  const JOB_TYPE_LABEL: Record<string, string> = {
    FULL_TIME: "Full-time",
    PART_TIME: "Part-time",
    CONTRACT: "Contract",
    INTERN: "Internship",
  };
  const JOB_TYPE_TONE: Record<string, "default" | "info" | "warning" | "success" | "secondary"> = {
    FULL_TIME: "default",
    PART_TIME: "info",
    CONTRACT: "warning",
    INTERN: "success",
  };
  const money = useMoney();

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
          </div>
        </div>
      ),
    },
    {
      key: "department",
      header: "Department",
      width: "140px",
      sortValue: (r) => r.department ?? "",
      cell: (r) => <Badge variant="outline">{r.department ?? "—"}</Badge>,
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
      sortValue: (r) => r.type,
      cell: (r) => <Badge variant={JOB_TYPE_TONE[r.type] ?? "secondary"} size="sm">{JOB_TYPE_LABEL[r.type] ?? r.type}</Badge>,
    },
    {
      key: "isRemote",
      header: "Remote",
      width: "90px",
      align: "center",
      sortValue: (r) => (r.isRemote ? 1 : 0),
      cell: (r) => (r.isRemote ? <Badge variant="success" size="sm" dot>Yes</Badge> : <Badge variant="secondary" size="sm">No</Badge>),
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
      cell: (r) => <Badge variant="info" size="sm">{r.experienceLevel ?? r.level ?? "—"}</Badge>,
    },
    {
      key: "deadline",
      header: "Deadline",
      width: "120px",
      sortValue: (r) => r.deadline ?? "",
      cell: (r) => r.deadline ? <span className="text-[13px] tabular-nums text-muted-foreground">{fmtDate(r.deadline)}</span> : <span className="text-[12px] text-muted-foreground">— open —</span>,
    },
    {
      key: "hiringManager",
      header: "Hiring Manager",
      width: "160px",
      sortValue: (r) => r.hiringManager ?? "",
      cell: (r) => (
        <div className="flex items-center gap-2">
          <EmployeeAvatar name={r.hiringManager ?? "—"} size="xs" />
          <span className="truncate text-[13px]">{r.hiringManager ?? "—"}</span>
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
      cell: (r) => <span className="tabular-nums"><span className="font-medium">{r.applicants ?? 0}</span><span className="ml-1 text-xs text-muted-foreground"> {r.applicants === 1 ? "candidate" : "candidates"}</span></span>,
    },
    {
      key: "status",
      header: "Status",
      width: "120px",
      sortValue: (r) => r.status,
      cell: (r) => <Badge variant={jobStatusVariant[r.status]} dot>{JOB_STATUS_LABEL[r.status] ?? r.status}</Badge>,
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
          <EntityRowActions entity="jobs" module="job" id={r.id} name={r.title} editActionId="create-job" />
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
        description="Open positions will appear here."
        primaryLabel={canCreate ? "New job" : undefined}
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
      searchKeys={["title", "department", "hiringManager", "id", "type", "location"]}
      defaultSort={{ key: "postedDate", dir: "desc" }}
      bulkActions={[
        ...(canEdit ? [{
          label: "Mark filled",
          onClick: async (sel: Job[]) => {
            await Promise.all(sel.map((r) => updateStatus(jobService, r.id, "filled")));
            queryClient.invalidateQueries({ queryKey: ["jobs"] });
            toast.success(`${sel.length} job(s) marked filled`);
          },
        }] : []),
        ...(canExport ? [{ label: "Export", onClick: (sel: Job[]) => exportJobsCsv(sel) }] : []),
      ]}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Candidates table                                                   */
/* ------------------------------------------------------------------ */

function CandidatesTable({ applications, isLoading }: { applications: JobApplication[]; isLoading: boolean }) {
  const canSchedule = useCan("interviews", "create");
  const canEdit = useCan("job", "edit");
  const canExport = useCan("job", "export");
  const columns: Column<JobApplication>[] = [
    {
      key: "candidateName",
      header: "Candidate",
      width: "minmax(220px,1.3fr)",
      sortValue: (r) => r.candidateName,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <EmployeeAvatar name={r.candidateName} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-medium text-foreground">{r.candidateName}</p>
            <p className="truncate text-[11px] text-muted-foreground">{r.candidateEmail ?? "—"}</p>
          </div>
        </div>
      ),
    },
    {
      key: "jobTitle",
      header: "Applied for",
      width: "minmax(200px,1fr)",
      sortValue: (r) => r.jobTitle ?? "",
      cell: (r) => (
        <div className="flex items-center gap-2">
          <Briefcase className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="truncate text-[13px]">{r.jobTitle}</span>
        </div>
      ),
    },
    {
      key: "stage",
      header: "Stage",
      width: "130px",
      sortValue: (r) => r.stage,
      cell: (r) => <Badge variant={stageVariant[r.stage] ?? "default"} dot>{PIPELINE_STAGES.find((s) => s.key === r.stage)?.label ?? "Rejected"}</Badge>,
    },
    {
      key: "source",
      header: "Source",
      width: "120px",
      sortValue: (r) => r.source ?? "",
      cell: (r) => r.source ? <Badge variant={sourceVariant[r.source] ?? "secondary"}>{r.source}</Badge> : <span className="text-[12px] text-muted-foreground">—</span>,
    },
    {
      key: "score",
      header: "Score",
      width: "90px",
      align: "right",
      sortValue: (r) => r.score ?? 0,
      cell: (r) => <ScoreChip value={r.score} />,
    },
    {
      key: "appliedDate",
      header: "Applied",
      width: "130px",
      sortValue: (r) => r.appliedDate,
      cell: (r) => <span className="text-[13px] text-muted-foreground">{fmtDate(r.appliedDate)}</span>,
    },
    {
      key: "actions",
      header: "",
      width: "112px",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {r.resumeUrl && /^(https?:\/\/|\/)/i.test(r.resumeUrl) && (
            <Button variant="ghost" size="icon-sm" asChild>
              <a href={r.resumeUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open ${r.candidateName}'s resume`} title="Open resume">
                <FileText className="h-4 w-4" />
              </a>
            </Button>
          )}
          {canSchedule && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Schedule interview"
              title="Schedule interview"
              onClick={() => openActionById("create-interview", { initialValues: { candidateName: r.candidateName, jobId: r.jobId } })}
            >
              <Clock className="h-4 w-4" />
            </Button>
          )}
          <EntityRowActions
            entity="jobApplications"
            module="job"
            id={r.id}
            name={r.candidateName}
            editActionId="create-job-application"
            approveStatus={r.stage === "HIRED" || r.stage === "REJECTED" ? undefined : "HIRED"}
            approveCopy={{ label: "Mark as hired", done: "marked as hired", confirm: { title: `Mark ${r.candidateName} as hired?`, description: "This ends their application. Add them as an employee afterwards." } }}
            rejectStatus={r.stage === "HIRED" || r.stage === "REJECTED" ? undefined : "REJECTED"}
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

  if (applications.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No candidates yet"
        description="Candidates in a job's pipeline show here."
        primaryLabel={canEdit ? "Add candidate" : undefined}
        primaryAction={() => openActionById("create-job-application")}
      />
    );
  }

  return (
    <DataTable<JobApplication>
      columns={columns}
      data={applications}
      getRowId={(r) => r.id}
      searchPlaceholder="Search candidates, roles, sources..."
      searchKeys={["candidateName", "jobTitle", "source", "id"]}
      defaultSort={{ key: "score", dir: "desc" }}
      bulkActions={[
        ...(canExport ? [{ label: "Export", onClick: (sel: JobApplication[]) => exportCandidatesCsv(sel) }] : []),
      ]}
    />
  );
}

function exportCandidatesCsv(applications: JobApplication[]) {
  if (applications.length === 0) {
    toast.error("No candidates to export");
    return;
  }
  exportRowsToCsv(
    "candidates",
    [
      { header: "Name", value: (r: JobApplication) => r.candidateName },
      { header: "Email", value: (r: JobApplication) => r.candidateEmail ?? "" },
      { header: "Applied for", value: (r: JobApplication) => r.jobTitle ?? "" },
      { header: "Stage", value: (r: JobApplication) => r.stage },
      { header: "Source", value: (r: JobApplication) => r.source ?? "" },
      { header: "Score", value: (r: JobApplication) => r.score ?? "" },
      { header: "Applied", value: (r: JobApplication) => r.appliedDate },
    ],
    applications,
  );
  toast.success(`${applications.length} candidate(s) exported`);
}

/* ------------------------------------------------------------------ */
/*  Templates grid                                                     */
/* ------------------------------------------------------------------ */

function TemplatesGrid({ templates, isLoading }: { templates: JobTemplate[]; isLoading: boolean }) {
  const queryClient = useQueryClient();
  const { remove } = useJobTemplates();
  const canExport = useCan("job", "export");
  const canDelete = useCan("job", "delete");
  const canCreate = useCan("job", "create");
  const canEdit = useCan("job", "edit");
  const [editing, setEditing] = React.useState<JobTemplate | null>(null);
  const [creating, setCreating] = React.useState(false);
  const [applyingId, setApplyingId] = React.useState<string | null>(null);

  const TONE_ICONS: { icon: LucideIcon; cls: string }[] = [
    { icon: Building2, cls: "bg-primary/10 text-primary ring-primary/15" },
    { icon: Building2, cls: "bg-info/10 text-info ring-info/20" },
    { icon: Sparkles, cls: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25" },
    { icon: Target, cls: "bg-success/10 text-success ring-success/20" },
    { icon: TrendingUp, cls: "bg-destructive/10 text-destructive ring-destructive/20" },
  ];

  const handleUse = async (t: JobTemplate) => {
    setApplyingId(t.id);
    try {
      await applyJobTemplate(t.id);
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      queryClient.invalidateQueries({ queryKey: ["jobTemplates"] });
      toast.success(`Created a new job from "${t.title}"`);
    } catch (e) {
      toast.error((e instanceof Error ? e.message : undefined) ?? "Failed to apply template");
    } finally {
      setApplyingId(null);
    }
  };

  const handleExport = () => {
    if (templates.length === 0) {
      toast.error("No templates to export");
      return;
    }
    exportRowsToCsv(
      "job-templates",
      [
        { header: "Title", value: (t: JobTemplate) => t.title },
        { header: "Department", value: (t: JobTemplate) => t.department ?? "" },
        { header: "Seniority", value: (t: JobTemplate) => t.seniority },
        { header: "Uses", value: (t: JobTemplate) => t.usageCount },
      ],
      templates,
    );
    toast.success(`${templates.length} template(s) exported`);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-[15px] font-semibold text-foreground">Job templates</h3>
          <p className="text-[13px] text-muted-foreground">Reusable postings{canCreate && ' — "Use template" creates a real job for you'}</p>
        </div>
        <div className="flex items-center gap-2">
          {canExport && (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={handleExport}>
              <Download className="h-4 w-4" /> Export
            </Button>
          )}
          {canCreate && (
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" /> New template
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
        </div>
      ) : templates.length === 0 ? (
        <EmptyState
          icon={LayoutTemplate}
          title="No templates yet"
          description="Job-posting templates to reuse across roles show here."
          primaryLabel={canCreate ? "New template" : undefined}
          primaryAction={() => setCreating(true)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {templates.map((t, i) => {
            const { icon: Icon, cls } = TONE_ICONS[i % TONE_ICONS.length];
            return (
              <Card key={t.id} interactive className="flex flex-col">
                <CardHeader className="flex-row items-start gap-3">
                  <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1", cls)}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <CardTitle className="truncate text-[15px]">{t.title}</CardTitle>
                    <CardDescription className="mt-0.5 flex items-center gap-1.5">
                      <Building2 className="h-3 w-3" /> {t.department ?? "No department"}
                      <span className="text-muted-foreground/50">·</span>
                      {t.seniority}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-1">
                    {canEdit && (
                      <Button variant="ghost" size="icon-sm" aria-label={`Edit ${t.title}`} onClick={() => setEditing(t)}>
                        <Settings2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    {canDelete && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() =>
                          openConfirm({
                            title: `Delete ${t.title}?`,
                            description: "This can't be undone.",
                            onConfirm: () => remove(t.id).catch(() => undefined),
                            tone: "destructive",
                            confirmLabel: "Delete",
                          })
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="flex-1 pt-0">
                  <p className="text-[13px] leading-snug text-muted-foreground">{t.description || "No description"}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Badge variant="outline" size="sm">{t.usageCount} uses</Badge>
                    {t.isRemote && <Badge variant="success" size="sm">Remote</Badge>}
                  </div>
                </CardContent>
                {canCreate && <CardFooter className="justify-end border-t border-border/60 pt-4">
                  <Button variant="subtle" size="sm" className="gap-1.5" disabled={applyingId === t.id} onClick={() => handleUse(t)}>
                    <Plus className="h-3.5 w-3.5" /> {applyingId === t.id ? "Creating…" : "Use template"}
                  </Button>
                </CardFooter>}
              </Card>
            );
          })}
        </div>
      )}

      {(editing || creating) && (
        <JobTemplateFormDialog template={editing} isNew={creating} onClose={() => { setEditing(null); setCreating(false); }} />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Reports — computed from live jobs + applications                   */
/* ------------------------------------------------------------------ */

function ReportsView({ jobs, applications }: { jobs: Job[]; applications: JobApplication[] }) {
  const funnel = PIPELINE_STAGES.map((s, i) => ({
    stage: s.label,
    value: applications.filter((a) => PIPELINE_STAGES.slice(i).some((atOrPast) => atOrPast.key === a.stage)).length,
    fill: ["oklch(0.7 0.04 255)", "oklch(0.6 0.14 240)", "oklch(0.74 0.16 75)", "oklch(0.62 0.15 150)", "oklch(0.55 0.18 255)"][i],
  }));
  const maxFunnel = Math.max(1, ...funnel.map((f) => f.value));

  const hiredApps = applications.filter((a) => a.stage === "HIRED");
  const sourceCounts = new Map<string, number>();
  for (const a of hiredApps) {
    const key = a.source ?? "Unknown";
    sourceCounts.set(key, (sourceCounts.get(key) ?? 0) + 1);
  }
  const sourceColors = ["oklch(0.55 0.18 255)", "oklch(0.62 0.15 150)", "oklch(0.74 0.16 75)", "oklch(0.6 0.14 240)", "oklch(0.6 0.14 280)"];
  const hiresBySource = Array.from(sourceCounts.entries()).map(([name, value], i) => ({ name, value, fill: sourceColors[i % sourceColors.length] }));

  const jobById = new Map(jobs.map((j) => [j.id, j]));
  const ttfByJob = new Map<string, number[]>();
  for (const a of hiredApps) {
    const job = jobById.get(a.jobId);
    if (!job?.postedDate || !a.hiredAt) continue;
    const days = daysBetween(job.postedDate, a.hiredAt);
    const arr = ttfByJob.get(job.title) ?? [];
    arr.push(days);
    ttfByJob.set(job.title, arr);
  }
  const ttfData = Array.from(ttfByJob.entries()).map(([title, days]) => ({
    title,
    avg: Math.round(days.reduce((s, d) => s + d, 0) / days.length),
  }));
  const overallAvgTtf = averageTimeToFill([...jobById.values()] as Job[], hiredApps);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Funnel by stage</CardTitle>
            <CardDescription>Candidates currently at or past each pipeline stage</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={funnel} layout="vertical" margin={{ left: 8, right: 24, top: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <YAxis dataKey="stage" type="category" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} width={90} />
                  <Tooltip cursor={{ fill: "var(--muted)", opacity: 0.4 }} contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }} />
                  <Bar dataKey="value" radius={[0, 6, 6, 0]} maxBarSize={28}>
                    {funnel.map((d, i) => <Cell key={i} fill={d.fill} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 grid grid-cols-5 gap-3 border-t border-border pt-4">
              {funnel.map((d) => (
                <div key={d.stage} className="text-center">
                  <p className="text-[11px] text-muted-foreground">{d.stage}</p>
                  <p className="mt-0.5 text-lg font-semibold tabular-nums">{d.value}</p>
                  <p className="text-[11px] text-muted-foreground">{Math.round((d.value / maxFunnel) * 100)}%</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Hires by source</CardTitle>
            <CardDescription>{hiredApps.length} hire{hiredApps.length === 1 ? "" : "s"} total</CardDescription>
          </CardHeader>
          <CardContent>
            {hiresBySource.length === 0 ? (
              <div className="flex h-[200px] items-center justify-center text-[13px] text-muted-foreground">No hires yet</div>
            ) : (
              <>
                <div className="relative h-[200px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={hiresBySource} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="100%" paddingAngle={2} stroke="var(--card)" strokeWidth={2}>
                        {hiresBySource.map((d, i) => <Cell key={i} fill={d.fill} />)}
                      </Pie>
                      <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-2xl font-semibold tabular-nums">{hiredApps.length}</span>
                    <span className="text-[11px] text-muted-foreground">{hiredApps.length === 1 ? "hire" : "hires"}</span>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-1 gap-2">
                  {hiresBySource.map((d) => (
                    <div key={d.name} className="flex items-center justify-between text-[13px]">
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.fill }} /> {d.name}
                      </span>
                      <span className="font-medium tabular-nums">{d.value}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle>Time-to-fill by role</CardTitle>
            <CardDescription>Average days from posting to hire, per role hired so far</CardDescription>
          </div>
          <Badge variant="info" dot>{overallAvgTtf === null ? "No hires yet" : `${overallAvgTtf}d avg overall`}</Badge>
        </CardHeader>
        <CardContent>
          {ttfData.length === 0 ? (
            <div className="flex h-[200px] items-center justify-center text-[13px] text-muted-foreground">No completed hires yet</div>
          ) : (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ttfData} margin={{ left: -16, right: 8, top: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="title" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }} />
                  <Bar dataKey="avg" radius={[6, 6, 0, 0]} fill="oklch(0.55 0.18 255)" maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
